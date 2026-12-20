import { serverCodes } from "../app/server-codes";
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCompetition, settleCompetition, redactCompetition } from "../app/competition";
import type { LiveState, LiveSession } from "../app/live-types";

function fixture(count = 3, overrides: Partial<LiveSession> = {}) {
  const ids = Array.from({ length: count }, (_, i) => "p" + i);
  const session: LiveSession = {
    id: "weekly",
    clubId: "club",
    hostId: "host",
    name: "Weekly",
    game: "Tekken 8",
    online: false,
    venue: "Manila",
    start: Date.now() - 1000,
    end: Date.now() + 600000,
    fee: 50,
    capacity: 128,
    fixed: true,
    setups: 1,
    ratio: 4,
    format: "Single elimination",
    teamSize: 1,
    stamp: true,
    rsvps: ids.map((userId) => ({ userId, checkedIn: true, paid: false, status: "going" })),
    ...overrides,
  };
  const state: LiveState = {
    sessions: [session],
    profiles: {},
    notifications: [],
    social: { rooms: [], teams: [], entries: [], friends: [] },
    clubs: [
      {
        id: "club",
        name: "Club",
        games: [session.game],
        location: "Manila",
        description: "",
        approval: false,
        admin: "host",
        organizers: ["org"],
        members: ["host", "org"],
        requests: [],
      },
    ],
  };
  function act(uid: string, type: string, data: Record<string, unknown> = {}) {
    return applyCompetition(state, uid, { type: "comp:" + type, sessionId: "weekly", ...data }, serverCodes);
  }
  const event = () => state.competition!.events.weekly;
  return { state, session, act, event, ids };
}

test("team attendance, permissions, waitlist and idempotent updates", () => {
  const { session, act } = fixture(5, { teamSize: 5 });
  session.rsvps[0].checkedIn = false;
  const change = { userId: "p0", value: true };
  for (const type of ["paid", "check"]) {
    assert.throws(() => act("p0", type, change), /Organizer/);
    act("org", type, change);
    act("org", type, change);
  }
  assert.equal(session.rsvps[0].checkedIn, true);
  assert.equal(session.rsvps[0].paid, true);
  session.rsvps[1].status = "waitlist";
  assert.throws(() => act("org", "check", { userId: "p1", value: true }), /confirmed/);
  assert.throws(() => act("org", "generate"), /unavailable/);
});

test("rotating QR is bound to a session, expires in 30s and grants a stamp once", (t) => {
  process.env.QR_SIGNING_SECRET = "local-fixture";
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const { state, session, act } = fixture(5, { teamSize: 5 });
  assert.throws(() => act("p1", "qr"), /organizers/);
  const { token } = act("org", "qr") as { token: string };
  assert.throws(() => act("fan", "claim", { token: token + "x" }), /session/);
  state.sessions.push({ ...session, id: "other", stamp: true, rsvps: [] });
  assert.throws(
    () => applyCompetition(state, "fan", { type: "comp:claim", sessionId: "other", token }, serverCodes),
    /session/,
  );
  act("p1", "claim", { token });
  assert.throws(() => act("p1", "claim", { token }), /already/);
  t.mock.timers.tick(30000);
  assert.throws(() => act("fan", "claim", { token }), /expired/);
  act("fan", "claim", act("host", "qr") as { token: string });
  t.mock.timers.tick(7800000);
  assert.throws(() => act("org", "qr"), /closed/);
  assert.equal(settleCompetition(state), true);
  assert.equal(settleCompetition(state), false);
  assert.equal(state.competition?.stamps.length, 6);
  assert.equal(state.competition?.stamps.filter((s) => s.method === "auto").length, 4);
});

test("station calls, byes, confirmation, dispute and Elo are applied once", () => {
  const { state, act, event, session } = fixture();
  session.rsvps[1].setup = { platform: "PC", display: "LCD", controllers: 2 };
  act("org", "station", { number: 1, userId: "p1" });
  assert.throws(() => act("org", "station", { number: 1 }), /unused/);
  assert.throws(() => act("org", "check", { userId: "p1", value: false }), /assigned/);
  assert.throws(() => act("p2", "generate"), /Organizer/);
  act("org", "generate");
  assert.equal(event().matches[0].a, "p0");
  assert.equal(event().matches[0].b, "");
  const match = event().matches[1];
  const call = { number: 1, matchId: match.id };
  act("host", "call", call);
  assert.equal(state.notifications.length, 2);
  act("org", "start", call);
  assert.equal(event().stations[0].active, true);
  const report = { matchId: match.id, a: 2, b: 1 };
  assert.throws(() => act("p0", "report", report), /participant/);
  assert.throws(() => act(match.a, "report", { ...report, a: 1 }), /score/);
  act(match.a, "report", report);
  assert.throws(() => act(match.a, "confirm", report), /opponent/);
  assert.equal(state.competition!.ratings.length, 0);
  act(match.b, "confirm", report);
  assert.equal(event().stations[0].match, undefined);
  assert.throws(() => act(match.b, "confirm", report), /open/);
  assert.deepEqual(
    state.competition!.ratings.map((r) => r.rating),
    [1516, 1484],
  );
  const final = event().matches[2];
  const score = { matchId: final.id, a: 2, b: 0 };
  act(final.a, "report", score);
  act(final.b, "dispute", score);
  assert.throws(() => act(final.b, "resolve", score), /Organizer/);
  act("org", "resolve", { ...score, a: 1, b: 2 });
  assert.equal(event().champion, final.b);
  assert.equal(event().log.length, 5);
  redactCompetition(state, "p1");
  assert.equal(event().log.length, 0);
});

test("round-robin pools stay balanced and each pairing is unique", () => {
  const { act, ids, event } = fixture(17, { format: "Round robin" });
  act("org", "generate");
  const pairs = event().matches;
  const counts = ids.map((id) => pairs.filter((m) => m.a === id || m.b === id).length);
  assert.equal(Math.max(...counts), 5);
  assert.equal(Math.min(...counts), 4);
  assert.equal(new Set(pairs.map((m) => [m.a, m.b].sort().join("/"))).size, pairs.length);
});

test("Keep physical station controls out of online events", () => {
  const { act } = fixture(3, { online: true });
  for (const action of ["station", "call", "start", "casual", "release", "remove"]) {
    assert.throws(() => act("org", action, { number: 1 }), /in-person/);
  }
});

test("Enforce unique whole station numbers within the venue range", () => {
  const { act, event } = fixture();
  act("host", "station", { number: 999 });
  for (const number of [0, 1.5, 999, 1000]) {
    assert.throws(() => act("host", "station", { number }), /unused station/);
  }
  assert.deepEqual(event().stations, [{ number: 999 }]);
});

test("Cover release and reuse of a casual station", () => {
  const { act, event } = fixture();
  const station = { number: 7 };
  act("org", "station", station);
  act("org", "casual", station);
  assert.throws(() => act("org", "remove", station), /Free the station/);
  act("org", "release", station);
  act("org", "remove", station);
  assert.deepEqual(event().stations, []);
  act("org", "station", station);
  assert.equal(event().stations.length, 1);
});

test("Limit venue stations to available setups at variable capacity events", () => {
  const { act, event } = fixture(3, { fixed: false, setups: 1 });
  act("host", "station", { number: 1 });
  assert.throws(() => act("host", "station", { number: 2 }), /venue setups/);
  assert.equal(event().stations.length, 1);
});

test("Prevent duplicate assignments of a player-owned setup", () => {
  const { act, session, event } = fixture();
  session.rsvps[0].setup = { platform: "PC", display: "Monitor", controllers: 2 };
  act("host", "station", { number: 1, userId: "p0" });
  assert.throws(() => act("org", "station", { number: 2, userId: "p0" }), /without a station/);
  assert.equal(event().stations[0].owner, "p0");
});

test("Protect checked-in setup owners until their station is removed", () => {
  const { act, session } = fixture();
  session.rsvps[0].setup = { platform: "PS5", display: "TV", controllers: 2 };
  act("org", "station", { number: 3, userId: "p0" });
  const checkout = { userId: "p0", value: false };
  assert.throws(() => act("org", "check", checkout), /assigned/);
  act("org", "remove", { number: 3 });
  act("org", "check", checkout);
  assert.equal(session.rsvps[0].checkedIn, false);
});

test("Reject stale bracket seeds after the check-in list changes", () => {
  const { act, ids, event } = fixture();
  act("org", "check", { userId: ids[0], value: false });
  assert.throws(() => act("org", "generate", { seeds: ids }), /Refresh/);
  act("org", "generate", { seeds: ids.slice(1) });
  assert.equal(event().matches.length, 1);
});

test("Require three distinct players for a round robin", () => {
  const { act } = fixture(2, { format: "Round robin" });
  assert.throws(() => act("org", "generate"), /more players/);
});

test("Ensure every round robin pair meets exactly once", () => {
  const { act, event, ids } = fixture(4, { format: "Round robin" });
  act("host", "generate");
  const pairs = event().matches.map(({ a, b }) => [a, b].sort().join("/"));
  const expected = ids.flatMap((a, index) => ids.slice(index + 1).map((b) => a + "/" + b));
  assert.deepEqual(pairs.sort(), expected.sort());
});

test("Preserve the generated bracket when an organizer retries", () => {
  const { act, event } = fixture(4);
  act("org", "generate");
  const matches = structuredClone(event().matches);
  assert.throws(() => act("host", "generate"), /unavailable/);
  assert.deepEqual(event().matches, matches);
});
