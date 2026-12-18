import { melee, games } from "./catalog";
import { applyAction, emptyState, settle, visibleState } from "./live-state";
import type { LiveAction } from "./live-types";

export function createDemo() {
  let state = emptyState();
  const uid = "shaun";
  const now = Date.now();
  const hour = 3600000;
  const names = ["shaun", "kai", "bea", "migs", "ally", "dom", "mae", "nico"];
  names.forEach((name, i) => {
    state.profiles[name] = {
      id: name,
      name,
      region: "Sta. Mesa, Manila",
      games: [melee, "Tekken 8"],
      handles: {},
      photo: "/lobby/avatars/" + name + ".jpg",
    };
    if (i > 0 && i < 5) state.social.friends.push({ from: name, to: uid, accepted: i < 4 });
  });
  const clubs = ["PUP Melee", "Manila Melee", "PUP Esports Guild", "Friday Fight Club"];
  state.clubs = clubs.map((name, i) => ({
    id: "club" + i,
    name,
    admin: names[i],
    organizers: [],
    members: i === 0 ? names : names.slice(1),
    requests: [],
    location: "Manila",
    description: "Weekly games and local tournaments in Manila.",
    approval: false,
    games:
      i < 2 ? [melee] : i === 2 ? ["Valorant", "Counter-Strike 2"] : ["Tekken 8", "Street Fighter 6"],
  }));
  const titles = ["Friday Weekly #12", "Netplay Night", "Tekken Tuesdays", "Melee Monthly"];
  const competition = (state.competition = { events: {}, stamps: [], ratings: [] } as NonNullable<
    typeof state.competition
  >);
  for (let i = 0; i < 16; i++) {
    const old = i >= 4;
    const club = state.clubs[[0, 1, 3, 0][i % 4]];
    const start = now + hour * (old ? -24 * i : i === 0 ? -1 : i * 22);
    const id = "event" + i;
    const game = old ? games[(i - 4) % games.length] : club.games[0];
    const attendees = i === 2 ? names.slice(1) : names.slice(0, 6);
    state.sessions.push({
      id,
      clubId: club.id,
      hostId: club.admin,
      name: old ? "Weekly #" + (16 - i) : titles[i],
      game,
      online: i === 1,
      venue: i === 1 ? "Slippi" : "Quezon City",
      start,
      end: start + 4 * hour,
      fee: 0,
      capacity: 16,
      fixed: true,
      setups: 4,
      ratio: 4,
      format: "Single elimination",
      teamSize: 1,
      stamp: true,
      rsvps: attendees.map((userId) => ({
        userId,
        status: "going",
        paid: false,
        checkedIn: i === 0 || old,
      })),
    });
    if (old) competition.stamps.push({ sessionId: id, userId: uid, at: start + hour, method: "scan" });
  }
  competition.ratings = names.map((userId, i) => ({
    userId,
    clubId: "club0",
    game: melee,
    rating: 1620 - i * 35,
    played: 12,
    history: [],
  }));
  state.social.teams.push({
    id: "team1",
    captain: uid,
    name: "Kanto Five",
    tag: "K5",
    game: "Valorant",
    logo: "",
    invites: [],
    rating: 1500,
    wins: 0,
    losses: 0,
    roster: names
      .slice(0, 5)
      .map((uid, i) => ({
        uid,
        starter: true,
        role: ["Duelist", "Initiator", "Controller", "Sentinel", "Flex"][i],
      })),
  });
  state.notifications = names
    .slice(1, 4)
    .map((name, i) => ({
      id: name,
      userId: uid,
      text: name + " is going to " + titles[i],
      at: now - hour * (i + 1),
      read: false,
      sessionId: "event" + i,
    }));
  const urls = new Set<string>();
  const codes = {
    sign: (id: string, expires: number) => "demo:" + id + ":" + expires,
    verify: (id: string, token: unknown) => {
      if (
        typeof token !== "string" ||
        !token.startsWith("demo:" + id + ":") ||
        !(Number(token.split(":")[2]) > Date.now())
      )
        throw new Error("Scan this demo session’s current code.");
    },
  };
  return {
    view: () => visibleState(state, uid),
    update(action?: LiveAction) {
      const next = structuredClone(state);
      settle(next);
      const result = action ? applyAction(next, uid, action, codes) : undefined;
      state = next;
      return result;
    },
    async upload(file: File) {
      const url = URL.createObjectURL(file);
      urls.add(url);
      return url;
    },
    dispose() {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    },
  };
}
