import { test } from "node:test";
import assert from "node:assert/strict";
import { applySocial, emptySocial, redactSocial } from "../app/social-live";
import type { LiveState, LiveSession } from "../app/live-types";

function fixture() {
  const profiles = Object.fromEntries(
    Array.from({ length: 11 }, (_, i) => [
      String(i),
      { id: String(i), name: "Player " + i, region: "Manila", games: ["Valorant"], handles: {} },
    ]),
  );
  const event: LiveSession = {
    id: "x",
    clubId: "club",
    hostId: "10",
    game: "Valorant",
    name: "Cup",
    online: true,
    venue: "Online",
    start: Date.now(),
    end: Date.now() + 60000,
    teamSize: 5,
    fixed: true,
    capacity: 2,
    setups: 0,
    ratio: 1,
    fee: 0,
    stamp: false,
    rsvps: [],
    format: "Single elimination",
  };
  const state: LiveState = {
    profiles,
    notifications: [],
    social: emptySocial(),
    sessions: [event],
    clubs: [
      {
        id: "club",
        admin: "10",
        organizers: [],
        members: ["10"],
        requests: [],
        games: ["Valorant"],
        name: "Club",
        approval: false,
        location: "Manila",
        description: "",
      },
    ],
  };
  const act = (uid: number, type: string, args = {}) =>
    applySocial(state, String(uid), { type: "social." + type, session: "x", ...args });
  return { state, event, act };
}
test("requester cannot self-accept or inspect unrelated requests", () => {
  const { state, act } = fixture();
  act(1, "request", { player: "2" });
  assert.throws(() => act(1, "accept", { player: "2" }));
  const copy = structuredClone(state);
  redactSocial(copy, "3");
  assert.equal(copy.social.friends.length, 0);
  act(2, "accept", { player: "1" });
  assert.equal(state.social.friends[0].accepted, true);
});
test("registration, readiness, party privacy, veto and double confirmation", () => {
  const { state, event, act } = fixture();
  for (const captain of [0, 5]) {
    const create = { game: "Valorant", name: "Team " + captain, tag: captain ? "BB" : "AA" };
    const team = act(captain, "create", create);
    assert.throws(() => act(10, "create", create));
    assert.throws(() => act(10, "invite", { team, player: "3" }));
    const players = Array.from({ length: 5 }, (_, i) => String(captain + i));
    for (const player of players.slice(1)) {
      act(captain, "invite", { team, player });
      act(Number(player), "join", { team });
    }
    assert.throws(() => act(captain, "register", { team, players: players.slice(1) }));
    act(captain, "register", { team, players });
    for (const id of players) act(Number(id), "confirm", { team });
    assert.throws(() => act(captain, "confirm", { team }));
  }
  assert.equal(event.rsvps.length, 10);
  assert.throws(() => act(0, "start"));
  act(10, "start");
  const match = state.social.rooms[0],
    room = match.id;
  act(0, "code", { room, code: "secret" });
  const copy = structuredClone(state);
  redactSocial(copy, "10");
  assert.equal(copy.social.rooms[0].code, undefined);
  assert.throws(() => act(5, "veto", { room, map: "Bind" }));
  ["Ascent", "Bind", "Haven", "Lotus"].forEach((map, i) => act(i % 2 ? 5 : 0, "veto", { room, map }));
  const scores = [
    [13, 8],
    [13, 10],
  ];
  assert.throws(() => act(0, "report", { room, scores }));
  for (let i = 0; i < 10; i++) act(i, "ready", { room });
  assert.throws(() => act(0, "report", { room, scores: [...scores, [13, 1]] }));
  act(0, "report", { room, scores });
  const report = JSON.stringify(match.report);
  assert.throws(() => act(0, "verify", { room, report }));
  assert.throws(() => act(5, "verify", { room, report: "stale" }));
  act(5, "verify", { room, report });
  assert.throws(() => act(5, "verify", { room, report }));
  assert.deepEqual(
    state.social.teams.map((t) => t.rating),
    [1516, 1484],
  );
  assert.equal(match.code, undefined);
});

test("Reject reciprocal friend requests while an invitation is pending", () => {
  const { state, act } = fixture();
  act(1, "request", { player: "2" });
  assert.throws(() => act(2, "request", { player: "1" }), /pending/);
  assert.equal(state.social.friends.length, 1);
});

test("Allow senders to retract requests before acceptance", () => {
  const { state, act } = fixture();
  act(1, "request", { player: "2" });
  act(1, "remove", { player: "2" });
  assert.deepEqual(state.social.friends, []);
  assert.throws(() => act(2, "accept", { player: "1" }), /unavailable/);
});

test("Verify ignored requests leave both players free to reconnect", () => {
  const { state, act } = fixture();
  act(1, "request", { player: "2" });
  act(2, "ignore", { player: "1" });
  act(2, "request", { player: "1" });
  assert.deepEqual(state.social.friends, [{ from: "2", to: "1", accepted: false }]);
});

test("Check friendship removal preserves unrelated connections", () => {
  const { state, act } = fixture();
  for (const player of ["1", "2"]) {
    act(0, "request", { player });
    act(Number(player), "accept", { player: "0" });
  }
  act(2, "remove", { player: "0" });
  assert.deepEqual(state.social.friends, [{ from: "0", to: "1", accepted: true }]);
});

test("Check normalized team tag uniqueness within each game", () => {
  const { state, act } = fixture();
  const input = { game: "Valorant", name: "Manila", tag: " mn " };
  act(0, "create", input);
  assert.equal(state.social.teams[0].tag, "MN");
  assert.throws(() => act(1, "create", { ...input, tag: "MN" }), /taken/);
  act(1, "create", { ...input, game: "Counter-Strike 2" });
  assert.equal(state.social.teams.length, 2);
});

test("Restrict pending roster invitations to captains and their recipients", () => {
  const { state, act } = fixture();
  const team = act(0, "create", { game: "Valorant", name: "Manila", tag: "mn" });
  for (const player of ["1", "2"]) act(0, "invite", { team, player });
  const invites = (uid: string) => {
    const copy = structuredClone(state);
    redactSocial(copy, uid);
    return copy.social.teams[0].invites;
  };
  assert.deepEqual(invites("0"), ["1", "2"]);
  assert.deepEqual(invites("1"), ["1"]);
  assert.deepEqual(invites("3"), []);
});

test("Invalidate a declined team invitation before a later join attempt", () => {
  const { state, act } = fixture();
  const team = act(0, "create", { game: "Valorant", name: "Manila", tag: "mn" });
  act(0, "invite", { team, player: "1" });
  act(1, "decline", { team });
  assert.throws(() => act(1, "join", { team }), /unavailable/);
  assert.equal(state.social.teams[0].roster.length, 1);
});

test("Place sixth roster members on the bench by default", () => {
  const { state, act } = fixture();
  const team = act(0, "create", { game: "Valorant", name: "Manila", tag: "mn" });
  for (let i = 1; i <= 5; i++) {
    act(0, "invite", { team, player: String(i) });
    act(i, "join", { team });
  }
  const roster = state.social.teams[0].roster;
  assert.equal(roster.filter((member) => member.starter).length, 5);
  assert.equal(roster[5].starter, false);
});

test("Reject duplicate starters even when a lineup has five entries", () => {
  const { state, act } = fixture();
  const team = act(0, "create", { game: "Valorant", name: "Manila", tag: "mn" });
  assert.throws(() => act(0, "register", { team, players: Array(5).fill("0") }), /5 starters/);
  assert.deepEqual(state.social.entries, []);
});

test("Require captains to join the starting lineup before registration", () => {
  const { state, act } = fixture();
  const team = act(0, "create", { game: "Valorant", name: "Manila", tag: "mn" });
  const players = ["1", "2", "3", "4", "5"];
  for (const player of players) {
    act(0, "invite", { team, player });
    act(Number(player), "join", { team });
  }
  assert.throws(() => act(0, "register", { team, players }), /captain must play/);
  assert.deepEqual(state.social.entries, []);
});
