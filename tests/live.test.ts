import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAction, emptyState, settle, visibleState } from "../app/live-state";

function fixture() {
  const state = emptyState();
  const ids = Array.from({ length: 4 }, () => crypto.randomUUID());
  const [host, first, second, third] = ids;
  const games = ["Tekken 8"];
  ids.forEach((uid, i) =>
    applyAction(state, uid, {
      type: "profile",
      games,
      handles: {},
      name: "player" + i,
      region: "Manila",
    }),
  );
  applyAction(state, host, {
    type: "club",
    name: "Manila locals",
    games,
    approval: true,
    location: "Manila",
    description: "",
  });
  const clubId = state.clubs[0].id;
  const input = {
    type: "session",
    name: "Friday locals",
    clubId,
    game: games[0],
    online: true,
    lobby: "secret",
    venue: "",
    start: Date.now() + 100000,
    end: Date.now() + 1000000,
    fee: 0,
    fixed: true,
    capacity: 1,
    setups: 0,
    ratio: 4,
    format: "Single elimination",
    teamSize: 1,
    stamp: true,
  };
  applyAction(state, host, input);
  const sessionId = state.sessions[0].id;
  return { state, host, first, second, third, input, sessionId, clubId };
}
test("approval, organizer grants, role revocation and profile uniqueness", () => {
  const { state, host, first, second, input, clubId } = fixture();
  assert.throws(() => applyAction(state, first, input));
  assert.throws(() =>
    applyAction(state, first, { ...state.profiles[first], name: " PLAYER0 ", type: "profile" }),
  );
  applyAction(state, first, { type: "join", clubId });
  assert.deepEqual(visibleState(state, second).clubs[0].requests, []);
  applyAction(state, host, { type: "approve", clubId, userId: first });
  applyAction(state, host, { type: "role", clubId, userId: first, promote: true });
  applyAction(state, first, input);
  assert.equal(state.sessions.length, 2);
  applyAction(state, host, { type: "remove", clubId, userId: first });
  assert.throws(() => applyAction(state, first, input));
  assert.throws(() => applyAction(state, host, { type: "leave", clubId }));
});
test("waitlist promotions use FIFO and private details are redacted", () => {
  const { state, first, second, third, sessionId } = fixture();
  const join = { type: "rsvp", sessionId };
  for (const id of [first, second, third]) applyAction(state, id, join);
  assert.throws(() => applyAction(state, first, join));
  assert.equal(visibleState(state, second).sessions[0].lobby, undefined);
  assert.equal(visibleState(state, first).sessions[0].lobby, "secret");
  applyAction(state, first, { type: "cancel", sessionId });
  assert.equal(visibleState(state, first).sessions[0].lobby, undefined);
  assert.equal(visibleState(state, second).sessions[0].lobby, "secret");
  assert.deepEqual(
    state.sessions[0].rsvps.map((r) => r.status),
    ["going", "waitlist"],
  );
  assert.equal(visibleState(state, third).notifications.length, 0);
  assert.equal(visibleState(state, second).notifications.length, 1);
  assert.equal(settle(state), true);
  assert.equal(settle(state), false);
});
test("pledges expand capacity, bad input fails and confirmed check-ins cannot cancel", () => {
  const { state, host, first, second, input } = fixture();
  applyAction(state, host, { ...input, online: false, venue: "Hall", fixed: false });
  const s = state.sessions[0],
    join = { type: "rsvp", sessionId: s.id };
  applyAction(state, first, join);
  assert.equal(s.rsvps[0].status, "waitlist");
  assert.throws(() => applyAction(state, second, { ...join, setup: { controllers: 10 } }));
  applyAction(state, second, { ...join, setup: { platform: "PC", display: "monitor", controllers: 2 } });
  assert.equal(s.capacity, 4);
  assert.ok(s.rsvps.every((r) => r.status === "going"));
  applyAction(state, host, { type: "comp:check", sessionId: s.id, userId: first, value: true });
  assert.throws(() => applyAction(state, first, { type: "cancel", sessionId: s.id }));
});

test("Normalize display names once before checking profile collisions", () => {
  const { state, first } = fixture();
  const profile = state.profiles[first];
  assert.throws(
    () => applyAction(state, first, { ...profile, type: "profile", name: "Ｐlayer0" }),
    /name is taken/,
  );
  assert.equal(state.profiles[first], profile);
});

test("Keep community name comparisons independent of spacing and case", () => {
  const { state, first } = fixture();
  const club = state.clubs[0];
  assert.throws(
    () => applyAction(state, first, { ...club, type: "club", name: " MANILA LOCALS " }),
    /already exists/,
  );
  assert.equal(state.clubs.length, 1);
});

test("Cover profile edits that preserve game order while removing duplicates", () => {
  const { state, first } = fixture();
  applyAction(state, first, {
    ...state.profiles[first],
    type: "profile",
    games: ["Valorant", "Tekken 8", "Valorant"],
  });
  assert.deepEqual(state.profiles[first].games, ["Valorant", "Tekken 8"]);
});

test("Require a completed profile before accepting community actions", () => {
  const { state, clubId } = fixture();
  assert.throws(() => applyAction(state, crypto.randomUUID(), { type: "join", clubId }), /profile first/);
  assert.deepEqual(state.clubs[0].requests, []);
});

test("Exercise direct membership in open clubs without a pending request", () => {
  const { state, first, clubId } = fixture();
  const club = state.clubs[0];
  club.approval = false;
  applyAction(state, first, { type: "join", clubId });
  assert.ok(club.members.includes(first));
  assert.deepEqual(club.requests, []);
});

test("Prevent duplicate membership requests from spamming admins", () => {
  const { state, first, host, clubId } = fixture();
  const join = { type: "join", clubId };
  applyAction(state, first, join);
  assert.throws(() => applyAction(state, first, join), /Already joined/);
  assert.deepEqual(state.clubs[0].requests, [first]);
  assert.equal(visibleState(state, host).notifications.length, 1);
});

test("Check that withdrawn requests cannot be approved later", () => {
  const { state, first, host, clubId } = fixture();
  applyAction(state, first, { type: "join", clubId });
  applyAction(state, first, { type: "leave", clubId });
  assert.throws(() => applyAction(state, host, { type: "approve", clubId, userId: first }), /unavailable/);
  assert.ok(!state.clubs[0].members.includes(first));
});

test("Allow a new membership request after an organizer declines", () => {
  const { state, first, host, clubId } = fixture();
  const join = { type: "join", clubId };
  applyAction(state, first, join);
  applyAction(state, host, { type: "decline", userId: first, clubId });
  assert.ok(!state.clubs[0].members.includes(first));
  applyAction(state, first, join);
  assert.deepEqual(state.clubs[0].requests, [first]);
});

test("Verify organizer permissions end when a member leaves voluntarily", () => {
  const { state, first, clubId, input } = fixture();
  const club = state.clubs[0];
  club.members.push(first);
  club.organizers.push(first);
  applyAction(state, first, { type: "leave", clubId });
  assert.ok(!club.organizers.includes(first));
  assert.throws(() => applyAction(state, first, input), /Organizer access/);
});

test("Keep membership removal restricted to the community admin", () => {
  const { state, first, second, clubId } = fixture();
  const club = state.clubs[0];
  club.members.push(first, second);
  club.organizers.push(first);
  assert.throws(() => applyAction(state, first, { type: "remove", clubId, userId: second }), /admin/);
  assert.ok(club.members.includes(second));
});

test("Limit community announcements to current members", () => {
  const { state, first, second, host, clubId } = fixture();
  state.clubs[0].members.push(first);
  applyAction(state, host, { type: "announce", clubId, message: "Doors at six" });
  assert.match(visibleState(state, first).notifications[0].text, /Doors at six/);
  assert.deepEqual(visibleState(state, second).notifications, []);
});

test("Check inbox read state stays private across recipients", () => {
  const { state, first, host, clubId } = fixture();
  state.clubs[0].members.push(first);
  applyAction(state, host, { type: "announce", clubId, message: "New venue" });
  applyAction(state, first, { type: "read" });
  assert.equal(visibleState(state, first).notifications[0].read, true);
  assert.equal(visibleState(state, host).notifications[0].read, false);
});
