import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { notify, isOrganizer } from "./live-types";
import type { LiveState, LiveAction, LiveSession } from "./live-types";

type Score = [number, number];
type Match = {
  id: string;
  round: number;
  pool?: number;
  slot: number;
  a: string;
  b: string;
  report?: Score;
  by?: string;
  disputed?: boolean;
  result?: Score;
  confirmedAt?: number;
};
type Station = { number: number; owner?: string; match?: string; active?: boolean; casual?: boolean };
type Competition = {
  matches: Match[];
  stations: Station[];
  format?: "pools" | "single";
  champion?: string;
  log: { at: number; actor: string; match: string; action: string; score?: Score }[];
};
export type CompetitionState = {
  events: Record<string, Competition>;
  stamps: { userId: string; sessionId: string; at: number; method: "auto" | "scan" }[];
  ratings: {
    clubId: string;
    game: string;
    userId: string;
    rating: number;
    played: number;
    history: { at: number; delta: number }[];
  }[];
};

function requireThat(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(reason);
}

function sign(sessionId: string, expires: number) {
  const secret =
    process.env.QR_SIGNING_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  requireThat(secret, "QR signing is not configured.");
  const data = `lobby:${sessionId}:${expires}`;
  return data + ":" + createHmac("sha256", secret).update(data).digest("base64url");
}

function verify(sessionId: string, token: unknown) {
  requireThat(typeof token === "string" && token.length < 256, "Invalid stamp code.");
  const expires = Number(token.split(":")[2]);
  const actual = Buffer.from(token);
  const expected = Buffer.from(sign(sessionId, expires));
  requireThat(
    actual.length === expected.length && timingSafeEqual(actual, expected),
    "This code is not for this session.",
  );
  requireThat(expires > Date.now(), "Code expired. Scan the current code.");
}

function schedule(event: Competition, round: number, slot: number, a: string, b: string, pool?: number) {
  event.matches.push({ id: randomUUID(), round, slot, a, b, pool });
}

// Pair the highest and lowest seeds. Missing opponents become automatic byes.
function generate(event: Competition, seeds: string[], pools: boolean) {
  requireThat(seeds.length >= (pools ? 3 : 2), "Check in more players first.");
  event.format = pools ? "pools" : "single";
  if (pools) {
    const count = Math.ceil(seeds.length / 8);
    const groups = Array.from({ length: count }, () => [] as string[]);
    seeds.forEach((id, i) => {
      const pool = Math.floor(i / count) % 2 ? count - 1 - (i % count) : i % count;
      groups[pool].push(id);
      for (const peer of groups[pool].slice(0, -1))
        schedule(event, 1, event.matches.length, peer, id, pool + 1);
    });
    return;
  }
  let order = [1, 2];
  while (order.length < seeds.length) {
    const total = order.length * 2 + 1;
    order = order.flatMap((n) => [n, total - n]);
  }
  for (let i = 0; i < order.length; i += 2) {
    const a = seeds[order[i] - 1],
      b = seeds[order[i + 1] - 1];
    if (b) schedule(event, 1, i / 2, a, b);
    else event.matches.push({ id: randomUUID(), round: 1, slot: i / 2, a, b: "", result: [1, 0] });
  }
  advance(event);
}

function winner(m: Match) {
  return m.result![0] > m.result![1] ? m.a : m.b;
}

function advance(event: Competition) {
  if (event.format !== "single") return;
  const last = event.matches[event.matches.length - 1].round;
  const round = event.matches.filter((m) => m.round === last);
  if (round.some((m) => !m.result)) return;
  if (round.length === 1) {
    event.champion = winner(round[0]);
    return;
  }
  for (let i = 0; i < round.length; i += 2)
    schedule(event, last + 1, i / 2, winner(round[i]), winner(round[i + 1]));
}

function getCompetition(state: LiveState): CompetitionState {
  return (state.competition ??= { events: {}, stamps: [], ratings: [] });
}

function issue(state: LiveState, session: LiveSession, userId: string, method: "auto" | "scan") {
  const c = getCompetition(state);
  if (c.stamps.some((s) => s.sessionId === session.id && s.userId === userId)) return false;
  c.stamps.unshift({ userId, sessionId: session.id, at: Date.now(), method });
  notify(state, userId, "Stamp collected for " + session.name, session.id);
  return true;
}

const claimClose = (s: LiveSession) => s.end + 7200000;
export function settleCompetition(state: LiveState) {
  let changed = false;
  for (const s of state.sessions) {
    if (!s.stamp || Date.now() < claimClose(s)) continue;
    for (const r of s.rsvps) if (r.checkedIn && issue(state, s, r.userId, "auto")) changed = true;
  }
  return changed;
}

export function redactCompetition(state: LiveState, uid: string) {
  if (!state.competition) return;
  for (const s of state.sessions) {
    const event = state.competition.events[s.id];
    if (event && !isOrganizer(state, uid, s)) event.log = [];
  }
}

function updateRatings(c: CompetitionState, s: LiveSession, m: Match) {
  const [a, b] = [m.a, m.b].map((userId) => {
    let row = c.ratings.find((r) => r.clubId === s.clubId && r.game === s.game && r.userId === userId);
    if (!row) {
      row = { clubId: s.clubId, game: s.game, userId, rating: 1500, played: 0, history: [] };
      c.ratings.push(row);
    }
    return row;
  });
  const expected = 1 / (1 + 10 ** ((b.rating - a.rating) / 400));
  const delta = Math.round(32 * ((winner(m) === m.a ? 1 : 0) - expected));
  for (const row of [a, b]) {
    const change = row === a ? delta : -delta;
    row.played++;
    row.rating += change;
    row.history.push({ at: m.confirmedAt!, delta: change });
  }
}

export function applyCompetition(state: LiveState, uid: string, action: LiveAction): unknown {
  const session = state.sessions.find((s) => s.id === action.sessionId);
  requireThat(session, "Session not found.");
  const c = getCompetition(state);
  const organizer = isOrganizer(state, uid, session);
  const type = action.type;
  if (type === "comp:claim" || type === "comp:qr") {
    const now = Date.now();
    requireThat(
      session.stamp && now >= session.start && now < claimClose(session),
      "The stamp window is closed.",
    );
    if (type === "comp:claim") {
      verify(session.id, action.token);
      requireThat(issue(state, session, uid, "scan"), "This stamp is already in your Passport.");
      return { collected: true };
    }
    requireThat(organizer, "Only organizers can display stamp codes.");
    return { token: sign(session.id, Math.min(now + 30000, claimClose(session))) };
  }
  const event: Competition = (c.events[session.id] ??= { stations: [], matches: [], log: [] });
  if (session.online)
    requireThat(
      ![
        "comp:station",
        "comp:casual",
        "comp:start",
        "comp:release",
        "comp:remove",
        "comp:call",
      ].includes(type),
      "Stations require an in-person event.",
    );
  const station = event.stations.find((s) => s.number === action.number);
  const match = event.matches.find((m) => m.id === action.matchId);
  if (!["comp:report", "comp:confirm", "comp:dispute"].includes(type))
    requireThat(organizer, "Organizer access required.");

  switch (type) {
    case "comp:check":
    case "comp:paid": {
      const r = session.rsvps.find((r) => r.userId === action.userId && r.status === "going");
      requireThat(r, "Only confirmed attendees can check in.");
      requireThat(typeof action.value === "boolean", "Specify the new attendance status.");
      if (type === "comp:paid") r.paid = action.value;
      else {
        requireThat(
          action.value ||
            !r.checkedIn ||
            (!event.format && !event.stations.some((st) => st.owner === r.userId)),
          "This player is already assigned to a station or bracket.",
        );
        r.checkedIn = action.value;
      }
      return;
    }
    case "comp:station": {
      const number = action.number;
      requireThat(
        typeof number === "number" &&
          Number.isInteger(number) &&
          number >= 1 &&
          number <= 999 &&
          !station,
        "Choose an unused station number from 1 to 999.",
      );
      if (action.userId) {
        const r = session.rsvps.find((r) => r.userId === action.userId);
        requireThat(
          r?.checkedIn && r.setup && !event.stations.some((st) => st.owner === r.userId),
          "Choose a checked-in setup without a station.",
        );
        event.stations.push({ number, owner: r.userId });
      } else {
        requireThat(
          session.fixed || event.stations.filter((st) => !st.owner).length < session.setups,
          "No more venue setups available.",
        );
        event.stations.push({ number });
      }
      return;
    }
    case "comp:release":
    case "comp:casual":
    case "comp:start":
    case "comp:remove":
      requireThat(station, "Station not found.");
      if (type === "comp:remove") {
        requireThat(!station.match && !station.casual, "Free the station first.");
        event.stations = event.stations.filter((st) => st !== station);
      } else if (type === "comp:start") {
        requireThat(station.match && station.match === action.matchId, "Call this match first.");
        station.active = true;
      } else if (type === "comp:casual") {
        requireThat(!station.match, "Station occupied.");
        station.casual = true;
      } else {
        requireThat((station.match ?? null) === (action.matchId ?? null), "The station has changed.");
        delete station.match;
        delete station.active;
        delete station.casual;
      }
      return;
    case "comp:generate": {
      requireThat(
        !event.format && session.format !== "Casual" && session.teamSize <= 1,
        "Bracket unavailable.",
      );
      const players = session.rsvps
        .filter((r) => r.checkedIn && r.status === "going")
        .map((r) => r.userId);
      const rating = (id: string) =>
        c.ratings.find((r) => r.userId === id && r.game === session.game && r.clubId === session.clubId)
          ?.rating ?? 1500;
      const seeds = action.seeds ?? players.sort((a, b) => rating(b) - rating(a));
      requireThat(
        Array.isArray(seeds) &&
          seeds.length === players.length &&
          new Set(seeds).size === players.length &&
          seeds.every((id) => players.includes(id)),
        "Refresh the list of checked-in players.",
      );
      generate(event, seeds, session.format === "Round robin");
      return;
    }
    case "comp:call": {
      requireThat(station && !station.match && !station.casual, "Choose a free station.");
      requireThat(match && !match.result && !match.report, "Choose a pending match.");
      const occupied = event.matches.some(
        (m) =>
          [m.a, m.b].some((id) => id === match.a || id === match.b) &&
          event.stations.some((st) => st.match === m.id),
      );
      requireThat(!occupied, "One of the players is already at a station.");
      station.match = match.id;
      for (const id of [match.a, match.b])
        notify(state, id, session.name + " · Called to station " + station.number, session.id);
      return;
    }
    case "comp:report":
    case "comp:resolve":
    case "comp:dispute":
    case "comp:confirm": {
      requireThat(match && !match.result, "Match is not open.");
      const participant = match.a === uid || match.b === uid;
      const log = { at: Date.now(), actor: uid, match: match.id, action: type };
      if (type === "comp:report" || type === "comp:resolve") {
        if (type === "comp:report")
          requireThat(participant && !match.report, "Only a participant can report a pending match.");
        else requireThat(match.disputed, "There is no dispute.");
        const a = action.a,
          b = action.b;
        requireThat(
          typeof a === "number" &&
            typeof b === "number" &&
            Number.isInteger(a) &&
            Number.isInteger(b) &&
            Math.min(a, b) >= 0 &&
            Math.max(a, b) === 2 &&
            a !== b,
          "Enter a completed best-of-three score.",
        );
        const score: Score = [a, b];
        event.log.push({ ...log, score });
        if (type === "comp:report") {
          match.by = uid;
          match.report = score;
          notify(
            state,
            uid === match.a ? match.b : match.a,
            session.name + " · Confirm the reported score",
            session.id,
          );
          return;
        }
        match.result = score;
      } else {
        requireThat(
          participant && match.report && match.by !== uid && !match.disputed,
          "Only the opponent may respond once.",
        );
        event.log.push(log);
        if (type === "comp:dispute") {
          match.disputed = true;
          notify(state, session.hostId, session.name + " · A score needs review", session.id);
          return;
        }
        match.result = match.report;
      }
      match.confirmedAt = Date.now();
      updateRatings(c, session, match);
      const st = event.stations.find((st) => st.match === match.id);
      if (st) {
        delete st.match;
        delete st.active;
      }
      for (const id of [match.a, match.b])
        notify(state, id, session.name + " · Result confirmed " + match.result.join("–"), session.id);
      advance(event);
      return;
    }
    default:
      throw new Error("Unknown competition action.");
  }
}
