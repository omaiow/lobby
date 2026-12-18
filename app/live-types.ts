import type { CompetitionState } from "./competition";
import type { SocialState } from "./social-live";

export type LiveAction = { type: string; [key: string]: unknown };
export type Profile = {
  id: string;
  name: string;
  region: string;
  games: string[];
  photo?: string;
  handles: Record<string, string>;
};
export type Club = {
  id: string;
  name: string;
  games: string[];
  location: string;
  description: string;
  logo?: string;
  approval: boolean;
  admin: string;
  organizers: string[];
  members: string[];
  requests: string[];
};
export type Setup = { platform: string; display: string; controllers: number };
export type RSVP = {
  userId: string;
  status: "going" | "waitlist";
  paid: boolean;
  checkedIn: boolean;
  reminded?: boolean;
  setup?: Setup;
};
export type LiveSession = {
  id: string;
  clubId: string;
  hostId: string;
  name: string;
  game: string;
  online: boolean;
  venue: string;
  lobby?: string;
  start: number;
  end: number;
  fee: number;
  capacity: number;
  fixed: boolean;
  setups: number;
  ratio: number;
  format: string;
  teamSize: number;
  stamp: boolean;
  art?: string;
  rsvps: RSVP[];
};
export type LiveState = {
  profiles: Record<string, Profile>;
  clubs: Club[];
  sessions: LiveSession[];
  notifications: {
    id: string;
    userId: string;
    text: string;
    at: number;
    read: boolean;
    sessionId?: string;
  }[];
  social: SocialState;
  competition?: CompetitionState;
};
export type LiveProps = {
  state: LiveState;
  uid: string;
  send: (action: LiveAction) => Promise<any>;
  busy: boolean;
};
export function isOrganizer(state: LiveState, uid: string, session: LiveSession) {
  const club = state.clubs.find((c) => c.id === session.clubId);
  return !!club && (club.admin === uid || club.organizers.includes(uid));
}
export function notify(state: LiveState, userId: string, text: string, sessionId?: string) {
  state.notifications.unshift({
    id: crypto.randomUUID(),
    userId,
    text,
    at: Date.now(),
    read: false,
    sessionId,
  });
}
