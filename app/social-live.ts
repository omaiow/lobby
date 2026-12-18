import type { LiveState, LiveAction } from "./live-types";

export const pools: Record<string, string[]> = {
  Valorant: ["Ascent", "Bind", "Haven", "Lotus", "Split"],
  "Counter-Strike 2": ["Mirage", "Inferno", "Nuke", "Ancient", "Anubis"],
  "Mobile Legends: Bang Bang": ["Game 1", "Game 2", "Game 3"],
};
export function teamGame(game: string) {
  return Object.hasOwn(pools, game);
}

type Member = { uid: string; role: string; starter: boolean };
export type Team = {
  id: string;
  captain: string;
  name: string;
  tag: string;
  game: string;
  logo: string;
  roster: Member[];
  invites: string[];
  rating: number;
  wins: number;
  losses: number;
};
type Entry = { session: string; team: string; players: string[]; confirmed: string[] };
type Score = [number, number];
export type Room = {
  id: string;
  session: string;
  round: number;
  teams: string[];
  ready: string[];
  code?: string;
  veto: string[];
  report?: { scores: Score[]; by: string; mvp?: string };
  winner?: string;
  finished?: number;
  approved?: boolean;
};
type Friendship = { from: string; to: string; accepted: boolean };
export type SocialState = { teams: Team[]; entries: Entry[]; rooms: Room[]; friends: Friendship[] };
export function emptySocial(): SocialState {
  return { teams: [], entries: [], rooms: [], friends: [] };
}
export function participants(s: SocialState, room: Room) {
  return room.teams.flatMap(
    (team) => s.entries.find((e) => e.team === team && e.session === room.session)?.players ?? [],
  );
}
export function redactSocial(state: LiveState, uid: string) {
  const s = state.social;
  s.friends = s.friends.filter((f) => f.accepted || [f.from, f.to].includes(uid));
  for (const team of s.teams)
    if (team.captain !== uid) team.invites = team.invites.filter((id) => id === uid);
  for (const room of s.rooms) if (!participants(s, room).includes(uid)) delete room.code;
}
export function series(game: string, veto: string[]) {
  const remaining = pools[game].filter((map) => !veto.includes(map));
  return game === "Mobile Legends: Bang Bang" ? remaining : [...veto.slice(2), ...remaining];
}
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function value(input: unknown, max: number) {
  check(
    typeof input === "string" && input.trim().length && input.trim().length <= max,
    "Enter a valid value.",
  );
  return input.trim();
}

function validScores(input: unknown, game: string): Score[] {
  check(Array.isArray(input) && [2, 3].includes(input.length), "Enter two or three maps.");
  const wins = [0, 0];
  for (const pair of input) {
    check(
      Array.isArray(pair) &&
        pair.length === 2 &&
        pair.every((n) => Number.isInteger(n) && n >= 0 && n <= 99),
      "Scores must be whole numbers from 0 to 99.",
    );
    const high = Math.max(...pair),
      low = Math.min(...pair);
    check(
      game === "Mobile Legends: Bang Bang"
        ? high === 1 && low === 0
        : high >= 13 && (high === 13 ? low <= 11 : high - low === 2),
      "Enter a winning map score.",
    );
    check(!wins.includes(2), "The series has already ended.");
    wins[pair[0] > pair[1] ? 0 : 1]++;
  }
  check(wins.includes(2), "A team needs two map wins.");
  return input;
}

function pairRound(state: LiveState, session: string, round: number, ids: string[]) {
  const s = state.social;
  for (let i = 0; i < ids.length; i += 2) {
    const teams = ids.slice(i, i + 2);
    const room: Room = {
      session,
      round,
      teams,
      id: crypto.randomUUID(),
      ready: [],
      veto: [],
      winner: teams.length === 1 ? teams[0] : undefined,
    };
    s.rooms.push(room);
    for (const id of participants(s, room))
      notify(
        state,
        id,
        teams.length === 1
          ? "Your team advances by bye."
          : "Round " + round + " is ready. Open your match room.",
        session,
      );
  }
}

import { isOrganizer, notify } from "./live-types";
import { validImage } from "./media-url";

export function applySocial(state: LiveState, uid: string, action: LiveAction): unknown {
  const s = state.social;
  const type = action.type.slice("social.".length);
  const actor = state.profiles[uid];
  check(actor, "Complete your profile.");
  const player = () => {
    const id = value(action.player, 80);
    check(Object.hasOwn(state.profiles, id), "Player not found.");
    return id;
  };
  if (["request", "accept", "ignore", "remove"].includes(type)) {
    const other = player();
    check(other !== uid, "Select another player.");
    const edge = s.friends.find((f) => [f.from, f.to].includes(other) && [f.from, f.to].includes(uid));
    if (type === "request") {
      check(!edge, "You are already connected or have a pending request.");
      s.friends.push({ from: uid, to: other, accepted: false });
      notify(state, other, actor.name + " sent a friend request.");
    } else {
      check(
        edge &&
          (type === "remove" ? edge.accepted || edge.from === uid : !edge.accepted && edge.to === uid),
        "Request unavailable.",
      );
      if (type === "accept") {
        edge.accepted = true;
        notify(state, other, actor.name + " accepted your request.");
      } else s.friends.splice(s.friends.indexOf(edge), 1);
    }
    return;
  }
  if (type === "create") {
    const game = value(action.game, 60),
      tag = value(action.tag, 4).toUpperCase(),
      name = value(action.name, 40);
    check(teamGame(game) && /^[A-Z]{2,4}$/.test(tag), "Choose a team game and a 2–4 letter tag.");
    check(!s.teams.some((t) => t.game === game && t.tag === tag), "That tag is taken for " + game + ".");
    const logo = action.logo ? value(action.logo, 1000) : "";
    check(!logo || validImage(logo), "Upload a team logo.");
    const id = crypto.randomUUID();
    s.teams.push({
      id,
      name,
      game,
      tag,
      logo,
      captain: uid,
      roster: [{ uid, role: "Flex", starter: true }],
      invites: [],
      wins: 0,
      losses: 0,
      rating: 1500,
    });
    return id;
  }
  const team = s.teams.find((t) => t.id === action.team);
  if (["invite", "join", "decline", "member"].includes(type)) {
    check(team, "Team not found.");
    if (type === "join" || type === "decline") {
      check(team.invites.includes(uid), "Invitation unavailable.");
      team.invites = team.invites.filter((id) => id !== uid);
      if (type === "join") {
        team.roster.push({ uid, role: "Flex", starter: team.roster.length < 5 });
        notify(state, team.captain, actor.name + " joined " + team.name);
      }
    } else {
      check(team.captain === uid, "Only the captain can manage this roster.");
      const id = player();
      const member = team.roster.find((m) => m.uid === id);
      if (type === "invite") {
        check(!member && !team.invites.includes(id), "Already invited or on the team.");
        team.invites.push(id);
        notify(state, id, "Invitation to join " + team.name);
      } else {
        check(member, "Player not on this roster.");
        member.role = value(action.role, 24);
        member.starter = action.starter === true;
      }
    }
    return;
  }

  const event = state.sessions.find((e) => e.id === action.session);
  check(event && event.teamSize === 5 && teamGame(event.game), "Choose a team session.");
  const organizer = isOrganizer(state, uid, event);
  const entries = s.entries.filter((e) => e.session === event.id);
  const rooms = s.rooms.filter((r) => r.session === event.id);
  if (["register", "confirm", "withdraw", "start"].includes(type)) {
    check(!rooms.length && Date.now() < event.end, "Registration is closed.");
    if (type === "start") {
      check(organizer, "Only the organizer can start the bracket.");
      const ids = entries.filter((e) => e.confirmed.length === 5).map((e) => e.team);
      check(ids.length >= 2, "At least two confirmed teams are needed.");
      pairRound(state, event.id, 1, ids);
      return;
    }
    check(team && team.game === event.game, "Team and session must have the same game.");
    const existing = entries.find((e) => e.team === team.id);
    if (type === "register") {
      const players = action.players;
      check(
        team.captain === uid && !existing,
        "Captain only. Withdraw the previous registration to change starters.",
      );
      check(
        Array.isArray(players) &&
          players.length === 5 &&
          new Set(players).size === 5 &&
          players.every((id) => team.roster.some((m) => m.uid === id)),
        "Pick 5 starters.",
      );
      check(players.includes(uid), "The captain must play to access the match room.");
      check(
        !entries.some((e) => e.players.some((id) => players.includes(id))),
        "A starter is already registered.",
      );
      check(entries.length < event.capacity, "This session is full.");
      s.entries.push({ session: event.id, team: team.id, players, confirmed: [] });
      for (const id of players) notify(state, id, "Confirm your place for " + team.name, event.id);
    } else {
      check(existing && existing.players.includes(uid), "Registration unavailable.");
      if (type === "withdraw") {
        check(
          !event.rsvps.some((r) => existing.players.includes(r.userId) && r.checkedIn),
          "A checked-in lineup cannot withdraw.",
        );
        s.entries.splice(s.entries.indexOf(existing), 1);
        event.rsvps = event.rsvps.filter((r) => !existing.players.includes(r.userId));
        for (const id of existing.players)
          notify(
            state,
            id,
            actor.name + " withdrew the lineup. Register again to change starters.",
            event.id,
          );
      } else {
        check(!existing.confirmed.includes(uid), "Already confirmed.");
        existing.confirmed.push(uid);
        if (existing.confirmed.length === 5)
          for (const userId of existing.players) {
            event.rsvps.push({ userId, status: "going", checkedIn: false, paid: !event.fee });
            notify(state, userId, team.name + " is registered.", event.id);
          }
      }
    }
    return;
  }
  const room = rooms.find((r) => r.id === action.room);
  check(room && room.teams.length === 2 && !room.winner, "Match unavailable.");
  const players = participants(s, room);
  if (type === "approve") {
    check(organizer, "Organizer only.");
    room.approved = true;
    return;
  }
  check(players.includes(uid), "Only match players can join.");
  if (type === "ready") {
    if (!room.ready.includes(uid)) room.ready.push(uid);
    return;
  }
  const captains = room.teams.map((id) => s.teams.find((t) => t.id === id)!);
  const side = captains.findIndex((t) => t.captain === uid);
  check(side >= 0, "Captains only.");
  const mlbb = event.game === "Mobile Legends: Bang Bang";
  if (type === "code") {
    room.code = value(action.code, 48);
  } else if (type === "veto") {
    const map = value(action.map, 32);
    check(
      !mlbb &&
        room.veto.length < 4 &&
        room.veto.length % 2 === side &&
        pools[event.game].includes(map) &&
        !room.veto.includes(map),
      "Invalid turn or map.",
    );
    room.veto.push(map);
  } else if (type === "report") {
    check(
      !room.report && (mlbb || room.veto.length === 4) && (room.approved || room.ready.length === 10),
      "Finish ready checks and map selection first.",
    );
    const scores = validScores(action.scores, event.game);
    const mvp = action.mvp ? value(action.mvp, 80) : undefined;
    check(!mvp || players.includes(mvp), "Invalid MVP.");
    room.report = { by: uid, scores, mvp };
    notify(state, captains[1 - side].captain, "Review the series result.", event.id);
  } else {
    check(
      room.report && room.report.by !== uid && action.report === JSON.stringify(room.report),
      "Review the current opposing captain's report.",
    );
    if (type === "reject") {
      notify(state, room.report.by, "Result rejected. Review the map scores.", event.id);
      room.report = undefined;
      return;
    }
    check(type === "verify", "Unknown action.");
    const first = room.report.scores.filter((pair) => pair[0] > pair[1]).length === 2;
    const [win, lose] = first ? captains : [...captains].reverse();
    room.winner = win.id;
    room.finished = Date.now();
    delete room.code;
    const delta = Math.round(32 / (1 + 10 ** ((win.rating - lose.rating) / 400)));
    win.rating += delta;
    lose.rating -= delta;
    win.wins++;
    lose.losses++;
    const round = rooms.filter((r) => r.round === room.round);
    if (round.length > 1 && round.every((r) => r.winner))
      pairRound(
        state,
        event.id,
        room.round + 1,
        round.map((r) => r.winner!),
      );
    for (const id of players) notify(state, id, win.name + " won the series.", event.id);
  }
}
