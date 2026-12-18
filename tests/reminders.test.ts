import { test } from "node:test";
import assert from "node:assert/strict";
import { remind } from "../supabase/functions/_shared/remind";

test("reminders respect the one-hour window and issue once per confirmed player", () => {
  const state = {
    sessions: [
      {
        name: "Weekly",
        id: "weekly",
        start: 3600001,
        rsvps: [
          { userId: "a", status: "going" },
          { userId: "b", status: "waitlist" },
        ],
      },
    ],
    notifications: [] as {
      userId: string;
      text: string;
      at: number;
      read: boolean;
      id: string;
    }[],
  };
  assert.equal(remind(state, 0), 0);
  assert.equal(remind(state, 1), 1);
  assert.equal(remind(state, 2), 0);
  assert.deepEqual(
    state.notifications.map((n) => n.userId),
    ["a"],
  );
});
