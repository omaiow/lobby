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
