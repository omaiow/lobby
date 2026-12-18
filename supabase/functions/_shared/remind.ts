type ReminderState = {
  sessions: {
    id: string;
    name: string;
    start: number;
    rsvps: { status: string; userId: string; reminded?: boolean }[];
  }[];
  notifications: {
    id: string;
    userId: string;
    sessionId?: string;
    text: string;
    at: number;
    read: boolean;
  }[];
};

export function remind(state: ReminderState, now = Date.now()) {
  let count = 0;
  for (const s of state.sessions) {
    if (s.start <= now || s.start > now + 3600000) continue;
    for (const r of s.rsvps) {
      if (r.status !== "going" || r.reminded) continue;
      state.notifications.unshift({
        id: crypto.randomUUID(),
        userId: r.userId,
        sessionId: s.id,
        text: s.name + " starts within the hour.",
        at: now,
        read: false,
      });
      r.reminded = true;
      count++;
    }
  }
  return count;
}
