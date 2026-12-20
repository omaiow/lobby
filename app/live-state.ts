import { remind } from "../supabase/functions/_shared/remind";
import { z } from "zod";
import { games } from "./catalog";
import { type StampCodes, applyCompetition, redactCompetition, settleCompetition } from "./competition";
import { applySocial, emptySocial, redactSocial, teamGame } from "./social-live";
import { validImage } from "./media-url";
import { isOrganizer, notify, type LiveAction, type LiveSession, type LiveState } from "./live-types";

const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
const game = z.enum(games);
const gameList = z
  .array(game)
  .min(1)
  .max(games.length)
  .transform((list) => [...new Set(list)]);
const image = z.union([z.literal(""), z.string().max(512).refine(validImage)]).optional();
const profile = z.object({
  name: text(20, 3),
  region: text(60),
  photo: image,
  games: gameList,
  handles: z.record(
    text(80).refine((v) => games.includes(v)),
    text(32, 0),
  ),
});
const community = z.object({
  name: text(48, 3),
  location: text(100),
  description: text(500, 0),
  games: gameList,
  approval: z.boolean(),
  logo: image,
});
const sessionInput = z.object({
  name: text(72, 3),
  game,
  online: z.boolean(),
  venue: text(160, 0),
  lobby: text(300, 0),
  start: z.number().int().positive().max(8640000000000000),
  end: z.number().int().positive().max(8640000000000000),
  fee: z.number().min(0).max(1000000),
  fixed: z.boolean(),
  capacity: z.number().int().min(1).max(1024),
  setups: z.number().int().min(0).max(64),
  ratio: z.number().int().min(1).max(32),
  teamSize: z.union([z.literal(1), z.literal(5)]),
  stamp: z.boolean(),
  art: image,
  format: z.enum(["Casual", "Single elimination", "Round robin"]),
});
const setup = z.object({
  platform: text(40),
  display: text(40),
  controllers: z.number().int().min(0).max(4),
});
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export function emptyState(): LiveState {
  return { profiles: {}, clubs: [], sessions: [], notifications: [], social: emptySocial() };
}
const normalized = (value: string) => value.normalize("NFKC").toLowerCase();

function updateAttendance(state: LiveState, s: LiveSession) {
  let confirmed = 0;
  let pledged = 0;
  for (const entry of s.rsvps) {
    if (entry.status === "going") confirmed++;
    if (entry.setup) pledged++;
  }
  // Losing a setup must not displace an already confirmed player.
  if (!s.fixed) s.capacity = (s.setups + pledged) * s.ratio;
  for (const r of s.rsvps) {
    if (confirmed >= s.capacity) break;
    if (r.status === "waitlist") {
      r.status = "going";
      confirmed++;
      notify(state, r.userId, "A spot opened up. You’re going to " + s.name, s.id);
    }
  }
}

export function applyAction(
  state: LiveState,
  uid: string,
  a: LiveAction,
  codes?: StampCodes,
): unknown {
  if (a.type === "profile") {
    const input = profile.parse(a);
    const name = normalized(input.name);
    check(
      !Object.values(state.profiles).some(
        (p) => p.id !== uid && normalized(p.name) === name,
      ),
      "That display name is taken.",
    );
    state.profiles[uid] = { ...input, games: input.games, id: uid };
    return;
  }
  const me = state.profiles[uid];
  check(me, "Finish your profile first.");
  if (a.type.startsWith("comp:")) return applyCompetition(state, uid, a, codes);
  if (a.type.startsWith("social.")) return applySocial(state, uid, a);
  if (a.type === "read") {
    for (const n of state.notifications) if (n.userId === uid) n.read = true;
    return;
  }
  if (a.type === "club") {
    const input = community.parse(a);
    const name = normalized(input.name);
    check(
      !state.clubs.some((c) => normalized(c.name) === name),
      "That community already exists.",
    );
    const id = crypto.randomUUID();
    state.clubs.push({
      ...input,
      games: input.games,
      id,
      admin: uid,
      organizers: [],
      members: [uid],
      requests: [],
    });
    return { id };
  }
  if (a.type === "rsvp" || a.type === "cancel") {
    const s = state.sessions.find((s) => s.id === a.sessionId);
    check(s && s.end > Date.now(), "Session unavailable or ended.");
    check(s.teamSize === 1, "Register through your team.");
    const r = s.rsvps.find((r) => r.userId === uid);
    if (a.type === "cancel") {
      check(r && !r.checkedIn, "Only unchecked RSVPs can be cancelled.");
      s.rsvps = s.rsvps.filter((entry) => entry !== r);
    } else {
      check(!r, "Already registered.");
      const pledge = a.setup ? setup.parse(a.setup) : undefined;
      const status =
        s.rsvps.filter((r) => r.status === "going").length < s.capacity ? "going" : "waitlist";
      s.rsvps.push({ userId: uid, status, paid: false, checkedIn: false, setup: pledge });
    }
    updateAttendance(state, s);
    return;
  }
  const club = state.clubs.find((c) => c.id === a.clubId);
  check(club, "Community not found.");
  const admin = club.admin === uid;
  const organizer = admin || club.organizers.includes(uid);
  switch (a.type) {
    case "join":
      check(!club.members.includes(uid) && !club.requests.includes(uid), "Already joined or requested.");
      if (club.approval) {
        club.requests.push(uid);
        notify(state, club.admin, me.name + " wants to join " + club.name);
      } else club.members.push(uid);
      break;
    case "leave":
      check(!admin, "The community needs its admin.");
      club.members = club.members.filter((id) => id !== uid);
      club.requests = club.requests.filter((id) => id !== uid);
      club.organizers = club.organizers.filter((id) => id !== uid);
      break;
    case "approve":
    case "decline": {
      const target = z.string().parse(a.userId);
      check(Object.hasOwn(state.profiles, target), "Player not found.");
      check(organizer && club.requests.includes(target), "Request unavailable.");
      club.requests = club.requests.filter((id) => id !== target);
      if (a.type === "approve") {
        club.members.push(target);
        notify(state, target, "You joined " + club.name);
      }
      break;
    }
    case "role":
    case "remove": {
      const target = z.string().parse(a.userId);
      check(Object.hasOwn(state.profiles, target), "Player not found.");
      check(
        admin && target !== uid && club.members.includes(target),
        "Only the admin can manage members.",
      );
      club.organizers = club.organizers.filter((id) => id !== target);
      if (a.type === "remove") club.members = club.members.filter((id) => id !== target);
      else if (a.promote === true) club.organizers.push(target);
      break;
    }
    case "announce": {
      check(organizer, "Organizer access required.");
      const message = text(400).parse(a.message);
      for (const id of club.members) notify(state, id, club.name + " · " + message);
      break;
    }
    case "session": {
      check(organizer, "Organizer access required.");
      const input = sessionInput.parse(a);
      check(club.games.includes(input.game), "Choose a game in this community.");
      check(input.end > input.start && input.end > Date.now(), "Check the start and end times.");
      check(input.online ? input.lobby : input.venue, "Enter the venue or online lobby details.");
      check(
        input.teamSize === 1 ||
          (teamGame(input.game) &&
            input.fixed &&
            input.format === "Single elimination" &&
            input.capacity >= 2),
        "Use fixed capacity for a supported team game.",
      );
      const id = crypto.randomUUID();
      state.sessions.unshift({
        ...input,
        teamSize: input.teamSize,
        id,
        clubId: club.id,
        hostId: uid,
        rsvps: [],
        capacity: input.fixed ? input.capacity : input.setups * input.ratio,
        venue: input.online ? "Online" : input.venue,
        lobby: input.online ? input.lobby : undefined,
      });
      return { id };
    }
    default:
      throw new Error("Unsupported action.");
  }
}
export function settle(state: LiveState) {
  const changed = settleCompetition(state);
  return remind(state) > 0 || changed;
}
export function visibleState(state: LiveState, uid: string) {
  const view = structuredClone(state);
  view.notifications = view.notifications.filter((n) => n.userId === uid);
  for (const c of view.clubs)
    if (c.admin !== uid && !c.organizers.includes(uid))
      c.requests = c.requests.filter((id) => id === uid);
  for (const s of view.sessions) {
    if (isOrganizer(view, uid, s)) continue;
    if (!s.rsvps.some((r) => r.userId === uid && r.status === "going")) delete s.lobby;
    for (const r of s.rsvps)
      if (r.userId !== uid) {
        delete r.setup;
        r.paid = false;
      }
  }
  redactCompetition(view, uid);
  redactSocial(view, uid);
  return view;
}
