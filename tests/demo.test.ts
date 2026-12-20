import test from "node:test";
import assert from "node:assert/strict";
import { createDemo } from "../app/demo";

test("demo RSVP changes stay in the current demo and can be reversed", () => {
  const demo = createDemo();
  const other = createDemo();
  const sessionId = "event2";
  const attendees = (instance: typeof demo) =>
    instance.view().sessions.find((s) => s.id === sessionId)!.rsvps;
  const before = attendees(demo);
  demo.update({ type: "rsvp", sessionId });
  assert.equal(attendees(demo).length, before.length + 1);
  assert.deepEqual(attendees(other), before);
  demo.update({ type: "cancel", sessionId });
  assert.deepEqual(attendees(demo), before);
});

test("editing a demo view cannot mutate its underlying state", () => {
  const demo = createDemo();
  const snapshot = demo.view();
  const originalName = snapshot.clubs[0].name;
  snapshot.clubs[0].name = "Edited copy";
  assert.equal(demo.view().clubs[0].name, originalName);
});

test("Allow organizers to manage seeded members without accepting unknown players", () => {
  const demo = createDemo();
  const role = { type: "role", clubId: "club0", userId: "kai", promote: true };
  demo.update(role);
  assert.deepEqual(demo.view().clubs[0].organizers, ["kai"]);
  assert.throws(() => demo.update({ ...role, userId: "missing" }), /Player not found/);
  demo.update({ ...role, promote: false });
  assert.deepEqual(demo.view().clubs[0].organizers, []);
});

test("Verify that removing a demo member also revokes organizer access", () => {
  const demo = createDemo();
  const target = { clubId: "club0", userId: "kai" };
  demo.update({ type: "role", ...target, promote: true });
  demo.update({ type: "remove", ...target });
  const club = demo.view().clubs[0];
  assert.ok(!club.members.includes("kai"));
  assert.ok(!club.organizers.includes("kai"));
});

test("Check that failed demo actions leave the visible snapshot intact", () => {
  const demo = createDemo();
  const before = demo.view();
  assert.throws(() => demo.update({ type: "leave", clubId: "club0" }), /admin/);
  assert.deepEqual(demo.view(), before);
});
