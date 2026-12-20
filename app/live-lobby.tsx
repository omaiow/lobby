"use client";

import { useCallback, useContext, useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "./auth-client";
import { ImageUploader, uploadImage as uploadToStorage } from "./auth-upload";
import { games, gameLabel, gameArt, gameBanners } from "./catalog";
import { LiveCompetition } from "./live-competition";
import { LivePassport, LiveProfile, LiveRankings } from "./live-profile";
import { LiveSocial } from "./live-social";
import { teamGame } from "./social-live";
import {
  isOrganizer,
  type Club,
  type LiveProps,
  type LiveSession,
  type LiveState,
  type LiveAction,
} from "./live-types";
import { Stamp } from "./stamp";
import { createDemo } from "./demo";
import { LobbyNav, DiscoverTop } from "./lobby-shell";
import { LobbyLoading } from "./lobby-loading";
import { CropInput } from "./crop-input";
import "./live.css";

type Props = { user?: User; layout: "web" | "mobile"; onExit: () => void };
const date = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
}).format;
const day = new Intl.DateTimeFormat("sv-SE").format;
const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function icon(name: string, size = 14) {
  return <img src={"/lobby/ui/" + name + ".svg"} width={size} height={size} alt="" />;
}
function portrait(profile: { photo?: string; name: string }) {
  return profile.photo ? (
    <img className="member-portrait" src={profile.photo} alt="" />
  ) : (
    <span className="member-portrait">{profile.name.slice(0, 1).toUpperCase()}</span>
  );
}
function go(page: string, id = "") {
  window.location.hash = page + (id ? "/" + id : "");
}
function useLobby(demo?: ReturnType<typeof createDemo>) {
  const [state, setState] = useState<LiveState | undefined>(() => demo?.view());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState("");
  const [claimed, setClaimed] = useState<string>();
  const revision = useRef(-1);
  const [, setMinute] = useState(0);
  const request = useCallback(
    async (action?: LiveAction) => {
      if (demo) {
        const result = demo.update(action);
        setState(demo.view());
        return result;
      }
      const client = getSupabase();
      const token = (await client?.auth.getSession())?.data.session?.access_token;
      if (!token) throw new Error("Please sign in again.");
      const response = await fetch("/api/lobby", {
        method: action ? "POST" : "GET",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
          "x-lobby-revision": String(revision.current),
        },
        body: action ? JSON.stringify(action) : undefined,
        signal: AbortSignal.timeout(20000),
      });
      if (response.status === 204) return;
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not connect to Lobby.");
      if (payload.revision > revision.current) {
        revision.current = payload.revision;
        setState(payload.state);
      }
      return payload.result;
    },
    [demo],
  );
  const refresh = useCallback(
    () =>
      request()
        .then(() => setOffline(""))
        .catch((e) => setOffline(message(e))),
    [request],
  );
  useEffect(() => {
    function refreshVisible() {
      if (!document.hidden) void refresh();
    }
    if (demo) {
      const timer = setInterval(refreshVisible, 30000);
      document.addEventListener("visibilitychange", refreshVisible);
      return () => {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", refreshVisible);
        demo.dispose();
      };
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const client = getSupabase();
    const channel = client
      ?.channel("lobby-revision")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "lobby_revision" },
        (event) => {
          if (!stopped && !document.hidden && Number(event.new.revision) > revision.current)
            void refresh();
        },
      )
      .subscribe();
    async function poll() {
      if (!document.hidden) {
        setMinute(Math.floor(Date.now() / 60000));
        await refresh();
      }
      if (!stopped) timer = setTimeout(poll, location.hash.startsWith("#Session/") ? 1500 : 7000);
    }
    void poll();
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      stopped = true;
      if (channel) void client?.removeChannel(channel);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [refresh, demo]);
  const send = useCallback(
    async (action: LiveAction) => {
      if (action.type === "comp:qr") return request(action);
      setError("");
      setBusy(true);
      try {
        const result = await request(action);
        if (action.type === "comp:claim" && result?.collected) setClaimed(String(action.sessionId));
        return result;
      } catch (e) {
        setError(message(e));
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [request],
  );
  return { state, busy, error, setError, offline, refresh, send, claimed, setClaimed };
}

export function LiveLobby({ user, layout, onExit }: Props) {
  const [demo] = useState(() => (user ? undefined : createDemo()));
  const { state, busy, error, setError, offline, refresh, send, claimed, setClaimed } = useLobby(demo);
  const [route, setRoute] = useState(() => window.location.hash.slice(1));
  const [page, id] = route.split("/");
  const uid = user?.id ?? "shaun";
  useEffect(() => {
    const change = () => {
      setRoute(window.location.hash.slice(1));
      setError("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [setError]);
  const me = state?.profiles[uid];
  const session = state?.sessions.find((s) => s.id === id);
  const club = state?.clubs.find((c) => c.id === id);
  const award = state?.sessions.find((s) => s.id === claimed);
  const unread = state?.notifications.filter((n) => !n.read).length || 0;
  const label = page || "Discover";
  const group = label === "Teams" ? "Friends" : label === "Passport" ? "Profile" : label;
  const subTabs =
    group === "Friends" ? ["Friends", "Teams"] : group === "Profile" ? ["Profile", "Passport"] : [];
  const shared = { state: state!, uid, busy, send };
  const profileProps = {
    ...shared,
    onExit,
    openSession: (key: string) => go("Session", key),
    openPlayer: (key: string) => go("Player", key),
  };
  const signOut = () => {
    history.replaceState(null, "", location.pathname);
    onExit();
  };
  function content() {
    if (!state) return null;
    if (!me) return <LiveProfile {...profileProps} onExit={signOut} />;
    if (award)
      return (
        <section className="stack me-collected" data-screen="Stamp collected">
          <div className="me-celebration">
            <div className="passport-stamps">
              <Stamp
                title={award.name}
                date={date(award.start)}
                art={award.art || gameArt[award.game]}
              />
            </div>
          </div>
          <b className="me-label">STAMP COLLECTED</b>
          <h2>{award.name}</h2>
          <p>{date(award.start)}</p>
          <button
            className="primary"
            onClick={() => {
              setClaimed(undefined);
              go("Passport");
            }}
          >
            View Passport
          </button>
        </section>
      );
    switch (label) {
      case "Club":
        return club ? <Community {...shared} club={club} /> : <p>Community not found.</p>;
      case "NewClub":
        return <CreateClub {...shared} />;
      case "NewSession":
        return <CreateSession {...shared} clubId={id} />;
      case "Session":
        return session ? <Detail {...shared} session={session} /> : <p>Session not found.</p>;
      case "Friends":
      case "Teams":
        return <LiveSocial {...shared} view={label} />;
      case "Player":
      case "Profile":
        if (label === "Player" && !Object.hasOwn(state.profiles, id)) return <p>Player not found.</p>;
        return <LiveProfile {...profileProps} userId={label === "Player" ? id : uid} onExit={signOut} />;
      case "Rankings":
        return <LiveRankings {...profileProps} />;
      case "Passport":
        return <LivePassport {...profileProps} />;
      case "Inbox":
        return (
          <>
            <div className="row">
              <h1>Notifications</h1>
              <button
                disabled={!unread || busy}
                onClick={() => void send({ type: "read" }).catch(() => {})}
              >
                Mark all read
              </button>
            </div>
            {!state.notifications.length && <p className="empty-note">No notifications yet.</p>}
            {state.notifications.map((n) => (
              <article className="panel stack" key={n.id}>
                <small>
                  {!n.read && "● "}
                  {date(n.at)}
                </small>
                {n.text}
                {n.sessionId && <button onClick={() => go("Session", n.sessionId)}>Open session</button>}
              </article>
            ))}
          </>
        );
      default:
        return <Browse {...shared} web={layout === "web"} mine={label === "Sessions"} />;
    }
  }
  const web = layout === "web";
  const discover = me && !award && label === "Discover";
  const navigate = (name: string) => {
    setClaimed(undefined);
    window.scrollTo(0, 0);
    go(name);
  };
  const bell = (
    <button
      className="text-button discover-bell"
      aria-label={"Inbox, " + unread + " unread"}
      onClick={() => navigate("Inbox")}
    >
      {icon("bell", 24)}
      {unread > 0 && <b>{unread}</b>}
    </button>
  );
  const active =
    group === "Sessions" || ["NewSession", "Session"].includes(label) ? "My sessions" : group;
  const [retrying, setRetrying] = useState(false);
  if (!state)
    return (
      <LobbyLoading
        label={retrying ? "Reconnecting" : "Loading your account"}
        error={retrying ? "" : offline}
        retry={async () => {
          setRetrying(true);
          try {
            await refresh();
          } finally {
            setRetrying(false);
          }
        }}
        exit={signOut}
      />
    );
  if (!me)
    return (
      <div className="live" data-mode={layout}>
        <div className="stack live-main">
          {error && <p role="alert">{error}</p>}
          {content()}
        </div>
      </div>
    );
  return (
    <ImageUploader.Provider value={demo?.upload ?? uploadToStorage}>
      <div className="prototype signed-shell">
        <header className="prototype-header" data-screen={discover ? "Discover" : label}>
          <button
            className="lobby-wordmark"
            onClick={() => (demo && discover ? signOut() : navigate("Discover"))}
          >
            Lobby
          </button>
          {bell}
        </header>
        <main key={route} className="prototype-main" data-screen={discover ? "Discover" : "Signed"}>
          {offline && <p role="status">Sync paused. {offline}</p>}
          {error && (
            <div role="alert" className="live-error">
              <span>{error}</span>
              <button onClick={() => setError("")}>Dismiss</button>
            </div>
          )}
          {discover ? (
            content()
          ) : (
            <div className="live" data-mode={layout}>
              {!award && subTabs.length > 0 && (
                <div className="live-subtabs">
                  {subTabs.map((tab) => (
                    <button key={tab} aria-pressed={label === tab} onClick={() => navigate(tab)}>
                      {tab}
                    </button>
                  ))}
                </div>
              )}
              <div className="stack live-main">{content()}</div>
            </div>
          )}
        </main>
        <LobbyNav
          active={active}
          select={(tab) => navigate(tab === "My sessions" ? "Sessions" : tab)}
          create={() => navigate("NewSession")}
          account={
            web && (
              <button type="button" className="web-account" onClick={() => navigate("Profile")}>
                {portrait(me)}
                <span>
                  <strong>{me.name}</strong>
                  <small>{me.region}</small>
                </span>
              </button>
            )
          }
        />
      </div>
    </ImageUploader.Provider>
  );
}

function Cards({ state, list }: { state: LiveState; list: LiveSession[] }) {
  if (!list.length) return <p className="empty-note">No sessions here yet.</p>;
  return (
    <div className="live-cards">
      {list.map((s) => (
        <button className="live-event" key={s.id} onClick={() => go("Session", s.id)}>
          <img src={"/lobby/" + gameBanners[s.game]} alt="" />
          <span>
            <small>
              {gameLabel(s.game)} · {s.venue}
            </small>
            <strong>{s.name}</strong>
            {date(s.start)}
            <small>
              {state.clubs.find((c) => c.id === s.clubId)?.name} · {count(s)} / {s.capacity}{" "}
              {s.teamSize > 1 ? "teams" : "going"}
            </small>
          </span>
        </button>
      ))}
    </div>
  );
}
const count = (s: LiveSession) => s.rsvps.filter((r) => r.status === "going").length / s.teamSize;
const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function Browse({ state, uid, mine, web }: LiveProps & { mine: boolean; web: boolean }) {
  const [q, query] = useState(""),
    [when, setWhen] = useState(""),
    [game, choose] = useState(""),
    [place, location] = useState("");
  const [past, showPast] = useState(false);
  const [expanded, expand] = useState(false);
  const [allClubs, expandClubs] = useState(false);
  const [filters, toggleFilters] = useState(false);
  const format = game === "Online" || game === "In-person";
  const now = Date.now();
  const clubNames = new Map(state.clubs.map((club) => [club.id, club.name]));
  const searchTerm = fold(q.trim());
  const locationTerm = fold(place.trim());
  const clubs = state.clubs.filter(
    (c) =>
      (!game || format || c.games.includes(game)) &&
      fold([c.name, c.location, ...c.games].join(" ")).includes(searchTerm) &&
      fold(c.location).includes(locationTerm),
  );
  const list = state.sessions
    .filter(
      (s) =>
        (mine || (past ? s.end <= now : s.end > now)) &&
        (!game || (format ? s.online === (game === "Online") : s.game === game)) &&
        (!when || day(s.start) === when) &&
        (!mine || isOrganizer(state, uid, s) || s.rsvps.some((r) => r.userId === uid)) &&
        (s.online || fold(s.venue).includes(locationTerm)) &&
        fold(
          [
            s.name,
            s.game,
            gameLabel(s.game),
            s.venue,
            clubNames.get(s.clubId),
          ].join(" "),
        ).includes(searchTerm),
    )
    .sort((a, b) => (past ? b.start - a.start : a.start - b.start));
  if (!mine) {
    const me = state.profiles[uid];
    let next: LiveSession | undefined;
    for (const session of state.sessions) {
      if (session.end <= now || (next && session.start >= next.start)) continue;
      if (session.rsvps.some((entry) => entry.userId === uid && entry.status === "going")) {
        next = session;
      }
    }
    const unread = state.notifications.filter((n) => !n.read).length;
    const filtered = Boolean(searchTerm || locationTerm || when || game || past);
    const limit = web ? 4 : 2;
    return (
      <>
        {!web && <h1 className="visually-hidden">Discover</h1>}
        <DiscoverTop
          web={web}
          region={me.region}
          query={q}
          onQuery={query}
          game={game || "All games"}
          onGame={(g) => choose(g === "All games" ? "" : g)}
          actions={
            <div className="web-discover-actions">
              <button
                className="discover-bell"
                aria-label={"Inbox, " + unread + " unread"}
                onClick={() => go("Inbox")}
              >
                {icon("bell", 24)}
                {unread > 0 && <b>{unread}</b>}
              </button>
              <button aria-label="Open profile" onClick={() => go("Profile")}>
                {portrait(me)}
              </button>
            </div>
          }
        />
        <div className="discover-columns">
          <div className="discover-section">
            <div className="section-heading">
              <h2>{past ? "Past sessions" : "Sessions near you"}</h2>
              <div className="browse-tools">
                <button
                  aria-label="Filter sessions"
                  className="text-button"
                  aria-expanded={filters}
                  onClick={() => toggleFilters(!filters)}
                >
                  {icon("sliders", 18)}
                </button>
                {list.length > limit && (
                  <button className="text-button" onClick={() => expand(!expanded)}>
                    {expanded ? "See fewer" : "See all"}
                  </button>
                )}
              </div>
            </div>
            {filters && (
              <div className="browse-filters">
                <input
                  aria-label="Location"
                  placeholder="Location"
                  value={place}
                  onChange={(e) => location(e.target.value)}
                />
                <input
                  type="date"
                  aria-label="Date"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                />
                <button className="text-button" onClick={() => showPast(!past)}>
                  {past ? "Upcoming" : "Past"}
                </button>
              </div>
            )}
            <div className="discover-cards" data-expanded="true">
              {(expanded ? list : list.slice(0, limit)).map((s) => (
                <button key={s.id} className="session-card" onClick={() => go("Session", s.id)}>
                  <img
                    src={"/lobby/" + gameArt[s.game]}
                    alt={gameLabel(s.game)}
                    width={52}
                    height={52}
                  />
                  <div className="session-card-copy">
                    <span className="session-badge">{s.online ? "Online" : "In-person"}</span>
                    <strong>{s.name}</strong>
                    <span>
                      {icon("calendar")}
                      {date(s.start)}
                    </span>
                    <span>
                      {icon("pin")}
                      {clubNames.get(s.clubId)} · {s.venue}
                    </span>
                    <span className="session-attendance">
                      {icon("friends")}
                      {count(s)}/{s.capacity} {s.teamSize > 1 ? "teams" : "going"}
                    </span>
                  </div>
                </button>
              ))}
              {!list.length && (
                <div className="browse-empty">
                  {icon("calendar", 24)}
                  <div>
                    <strong>{filtered ? "No matching sessions" : "No upcoming sessions"}</strong>
                    <p>
                      {filtered
                        ? "Try another game, location or date."
                        : "Sessions will appear here when a community publishes one."}
                    </p>
                  </div>
                  {filtered ? (
                    <button
                      className="secondary"
                      onClick={() => {
                        query("");
                        choose("");
                        location("");
                        setWhen("");
                        showPast(false);
                      }}
                    >
                      Clear filters
                    </button>
                  ) : (
                    !web && (
                      <button className="primary" onClick={() => go("NewSession")}>
                        Create session
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
            <div className="section-heading">
              <h2>Communities to join</h2>
              <div className="browse-tools">
                {clubs.length > limit && (
                  <button className="text-button" onClick={() => expandClubs(!allClubs)}>
                    {allClubs ? "See fewer" : "See all"}
                  </button>
                )}
                <button className="text-button" onClick={() => go("NewClub")}>
                  New community
                </button>
              </div>
            </div>
            <div className="discover-clubs">
              {(allClubs ? clubs : clubs.slice(0, limit)).map((c) => (
                <div className="community-row" key={c.id}>
                  <span className="community-art">
                    <img src={c.logo || "/lobby/" + gameBanners[c.games[0]]} alt="" />
                  </span>
                  <span>
                    <strong>{c.name}</strong>
                    <small>
                      {c.games.slice(0, 2).map(gameLabel).join(", ")} · {c.members.length}{" "}
                      {c.members.length === 1 ? "member" : "members"}
                    </small>
                  </span>
                  <button className="secondary" onClick={() => go("Club", c.id)}>
                    {c.members.includes(uid) ? "View" : "Join"}
                  </button>
                </div>
              ))}
              {!clubs.length && (
                <div className="browse-empty">
                  {icon("friends", 24)}
                  <div>
                    <strong>
                      {state.clubs.length ? "No matching communities" : "Start a community"}
                    </strong>
                    <p>
                      {state.clubs.length
                        ? "Try another search."
                        : "Bring your players together and host your first session."}
                    </p>
                  </div>
                </div>
              )}
            </div>
            {!web && list.length > 0 && (
              <button className="primary" onClick={() => go("NewSession")}>
                Create session
              </button>
            )}
          </div>
          <aside className="discover-aside">
            <div className="session-card">
              <small>Your next session</small>
              <strong>{next?.name || "No session booked"}</strong>
              <p>
                {next
                  ? date(next.start) + " · " + next.venue
                  : "Your next confirmed RSVP will appear here."}
              </p>
              {next && (
                <button className="primary" onClick={() => go("Session", next?.id)}>
                  View session
                </button>
              )}
            </div>
            <section className="web-card web-activity web-activity-compact">
              <div className="section-heading">
                <h3>Activity</h3>
                <button className="text-button" onClick={() => go("Inbox")}>
                  See all
                </button>
              </div>
              {state.notifications.slice(0, 4).map((n) => (
                <div key={n.id} className="web-activity-item">
                  {icon("bell", 18)}
                  <div>
                    <strong>{n.text}</strong>
                    <small>{date(n.at)}</small>
                  </div>
                </div>
              ))}
              {!state.notifications.length && <p>No recent activity.</p>}
            </section>
          </aside>
        </div>
      </>
    );
  }
  const current = list.filter((s) => s.end > now);
  const hosting = current.filter((s) => isOrganizer(state, uid, s));
  const attending = current.filter((s) => s.rsvps.some((r) => r.userId === uid));
  const previous = list.filter((s) => s.end <= now).reverse();
  const joined = clubs.filter((c) => c.members.includes(uid));
  const scan = list.filter(
    (s) =>
      s.stamp &&
      s.start <= now &&
      now < s.end + 7200000 &&
      s.rsvps.some((r) => r.userId === uid && r.status === "going") &&
      !state.competition?.stamps.some((x) => x.sessionId === s.id && x.userId === uid),
  );
  const jump = (s: LiveSession, target: string) => go("Session", s.id + "/" + target);
  return (
    <section className="social-screen session-list">
      <div className="section-heading">
        <h1>Sessions</h1>
        <div className="browse-tools">
          <button
            aria-label="Filter sessions"
            aria-expanded={filters}
            onClick={() => toggleFilters(!filters)}
            className="social-plain"
          >
            {icon("sliders", 20)}
          </button>
          {!web && (
            <button className="primary" onClick={() => go("NewSession")}>
              New session
            </button>
          )}
        </div>
      </div>
      {filters && (
        <>
          <div className="live-search">
            <input
              aria-label="Search sessions by game, community, or name"
              type="search"
              value={q}
              onChange={(e) => query(e.target.value)}
              placeholder="Search games, communities, sessions"
            />
            <input
              aria-label="Location"
              placeholder="Location"
              value={place}
              onChange={(e) => location(e.target.value)}
            />
            <input
              aria-label="Date"
              type="date"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </div>
          <div className="filter-strip">
            {["", ...games].map((g) => (
              <button key={g} aria-pressed={game === g} onClick={() => choose(g)}>
                {gameLabel(g) || "All games"}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="social-scan-banner">
        {icon("viewfinder", 36)}
        <span>
          <strong>At an event?</strong>
          <small>
            {scan.length ? "Scan the QR to collect your stamp" : "Join a session to collect a stamp"}
          </small>
        </span>
        <button
          className="primary social-button"
          onClick={() =>
            scan.length === 1 ? jump(scan[0], "stamp") : scan.length ? expand(!expanded) : go("Discover")
          }
        >
          {scan.length ? "Scan" : "Discover"}
        </button>
      </div>
      {expanded &&
        scan.length > 1 &&
        scan.map((s) => (
          <button key={s.id} onClick={() => jump(s, "stamp")}>
            {s.name}
          </button>
        ))}
      <h2>Hosting</h2>
      {!hosting.length && <p>No upcoming sessions to manage.</p>}
      {hosting.map((s) => (
        <section key={s.id} className="social-surface">
          <button className="social-plain social-hosting-title" onClick={() => go("Session", s.id)}>
            <strong>{s.name}</strong>
            {day(now) === day(s.start) && <span className="social-badge gold">Today</span>}
          </button>
          <small>
            {date(s.start)} · {s.venue} · {count(s)}/{s.capacity} {s.teamSize > 1 ? "teams" : "going"}
          </small>
          <div className="host-actions">
            <button onClick={() => jump(s, "checkin")}>Check-in</button>
            {!s.online && <button onClick={() => jump(s, "stations")}>Stations</button>}
            {s.stamp && <button onClick={() => jump(s, "stamp")}>Stamp QR</button>}
          </div>
        </section>
      ))}
      <h2>Going</h2>
      {!attending.length && <p>No upcoming RSVPs.</p>}
      {attending.map((s) => (
        <button
          key={s.id}
          className="social-plain social-going-card"
          onClick={() => go("Session", s.id)}
        >
          <img
            width="84"
            height="84"
            className="session-thumb"
            src={"/lobby/" + gameArt[s.game]}
            alt=""
          />
          <span className="social-card-text">
            <span className="social-badge">
              {s.rsvps.find((r) => r.userId === uid)?.status === "waitlist"
                ? "Waitlisted"
                : s.online
                  ? "Online"
                  : "In-person"}
            </span>
            <strong>{s.name}</strong>
            <small>
              {icon("calendar")}
              {date(s.start)}
            </small>
            <small>
              {icon("pin")}
              {s.venue}
            </small>
            <small>
              {icon("friends")}
              {count(s)}/{s.capacity} {s.teamSize > 1 ? "teams" : "going"}
            </small>
          </span>
        </button>
      ))}
      <h2>Past</h2>
      {!previous.length && <p className="empty-note">No past sessions yet.</p>}
      {previous.map((s) => (
        <button key={s.id} className="social-plain social-row" onClick={() => go("Session", s.id)}>
          <span className="social-person-copy">
            <strong>{s.name}</strong>
            <small>
              {date(s.start)} · {gameLabel(s.game)}
            </small>
          </span>
          {icon("chevron", 18)}
        </button>
      ))}
      <div className="section-heading">
        <h2>My communities</h2>
        <button className="text-button" onClick={() => go("NewClub")}>
          New community
        </button>
      </div>
      {!joined.length && <p>No matching communities.</p>}
      {joined.map((c) => (
        <button className="social-plain social-row" key={c.id} onClick={() => go("Club", c.id)}>
          <img
            className="session-thumb"
            src={c.logo || "/lobby/" + gameBanners[c.games[0]]}
            width={48}
            height={48}
            alt=""
          />
          <span className="social-person-copy">
            <strong>{c.name}</strong>
            <small>
              {c.location} · {c.members.length} {c.members.length === 1 ? "member" : "members"}
            </small>
          </span>
          {icon("chevron", 18)}
        </button>
      ))}
    </section>
  );
}

function CreateClub({ send, busy }: LiveProps) {
  const uploadImage = useContext(ImageUploader);
  const [error, setError] = useState(""),
    [saving, save] = useState(false);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save(true);
    setError("");
    try {
      const f = new FormData(e.currentTarget),
        logo = f.get("logo") as File;
      const { id } = await send({
        type: "club",
        name: f.get("name"),
        location: f.get("location"),
        description: f.get("description"),
        approval: f.has("approval"),
        games: f.getAll("game"),
        logo: logo.size ? await uploadImage(logo) : "",
      });
      go("Club", id);
    } catch (e) {
      setError(message(e));
    } finally {
      save(false);
    }
  }
  return (
    <form className="panel stack" onSubmit={create}>
      <h1>New community</h1>
      <label>
        Name
        <input name="name" minLength={3} maxLength={48} required />
      </label>
      <label>
        Location
        <input name="location" placeholder="City or online" maxLength={100} required />
      </label>
      <label>
        Description
        <textarea name="description" maxLength={500} />
      </label>
      <label>
        Logo
        <CropInput name="logo" />
      </label>
      <fieldset>
        <legend>Games · choose at least one</legend>
        <div className="row">
          {games.map((g) => (
            <label key={g}>
              <input type="checkbox" name="game" value={g} />
              {gameLabel(g)}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        <input name="approval" type="checkbox" />
        Require approval to join
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy || saving} className="primary">
        Create community
      </button>
    </form>
  );
}
function Community({ club, state, uid, send, busy }: LiveProps & { club: Club }) {
  const admin = club.admin === uid;
  const manage = admin || club.organizers.includes(uid);
  const joined = club.members.includes(uid),
    pending = club.requests.includes(uid);
  const act = (type: string, userId?: string, promote?: boolean) =>
    void send({ type, clubId: club.id, userId, promote }).catch(() => {});
  return (
    <>
      <div className="row">
        {club.logo && <img className="live-logo" src={club.logo} alt="" />}
        <h1>{club.name}</h1>
        {!admin && (
          <button disabled={busy} onClick={() => act(joined || pending ? "leave" : "join")}>
            {joined
              ? "Leave community"
              : pending
                ? "Cancel request"
                : club.approval
                  ? "Request to join"
                  : "Join"}
          </button>
        )}
        {manage && (
          <button className="primary" onClick={() => go("NewSession", club.id)}>
            Create session
          </button>
        )}
      </div>
      <p>
        {club.location} · {club.games.map(gameLabel).join(", ")}
      </p>
      <p>{club.description}</p>
      {manage && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            void send({ type: "announce", clubId: club.id, message: new FormData(form).get("message") })
              .then(() => form.reset())
              .catch(() => {});
          }}
        >
          <input
            required
            name="message"
            aria-label="Announcement"
            maxLength={400}
            placeholder="Message all members"
          />
          <button disabled={busy}>Announce</button>
        </form>
      )}
      <h2>Sessions</h2>
      <Cards state={state} list={state.sessions.filter((s) => s.clubId === club.id)} />
      {manage && club.requests.length > 0 && (
        <section className="panel stack">
          <h2>Requests</h2>
          {club.requests.map((key) => (
            <div className="row" key={key}>
              {state.profiles[key]?.name}
              <button disabled={busy} onClick={() => act("approve", key)}>
                Approve
              </button>
              <button disabled={busy} onClick={() => act("decline", key)}>
                Decline
              </button>
            </div>
          ))}
        </section>
      )}
      <section className="panel stack">
        <h2>Members · {club.members.length}</h2>
        {club.members.map((key) => (
          <div className="row" key={key}>
            <button onClick={() => go("Player", key)}>{state.profiles[key]?.name}</button>
            {club.admin === key ? "Admin" : club.organizers.includes(key) ? "Organizer" : "Player"}
            {admin && key !== uid && (
              <>
                <button disabled={busy} onClick={() => act("role", key, !club.organizers.includes(key))}>
                  {club.organizers.includes(key) ? "Make player" : "Make organizer"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Remove this community member?")) act("remove", key);
                  }}
                >
                  Remove
                </button>
              </>
            )}
          </div>
        ))}
      </section>
    </>
  );
}

function CreateSession({ state, uid, clubId, send, busy }: LiveProps & { clubId: string }) {
  const uploadImage = useContext(ImageUploader);
  const clubs = state.clubs.filter((c) => c.admin === uid || c.organizers.includes(uid));
  const [cid, choose] = useState(clubId || clubs[0]?.id);
  const club = clubs.find((c) => c.id === cid);
  const [game, setGame] = useState(club?.games[0]);
  const [online, setOnline] = useState(false),
    [teams, setTeams] = useState(false),
    [fixed, setFixed] = useState(true),
    [stamp, setStamp] = useState(true);
  const [error, setError] = useState(""),
    [working, save] = useState(false);
  if (!club)
    return (
      <section className="panel stack">
        <h1>Host a session</h1>
        <p>Create a community or ask an admin to make you an organizer first.</p>
        <button className="primary" onClick={() => go("NewClub")}>
          Create community
        </button>
      </section>
    );
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    save(true);
    try {
      const f = new FormData(e.currentTarget),
        file = f.get("art") as File | null;
      const result = await send({
        type: "session",
        clubId: cid,
        name: f.get("name"),
        online,
        game,
        stamp,
        venue: f.get("venue") || "",
        lobby: f.get("lobby") || "",
        start: Date.parse(String(f.get("start"))),
        end: Date.parse(String(f.get("end"))),
        fee: Number(f.get("fee")),
        fixed: teams || fixed,
        capacity: Number(f.get("capacity") || 1),
        setups: Number(f.get("setups")),
        ratio: Number(f.get("ratio") || 4),
        format: teams ? "Single elimination" : f.get("format"),
        teamSize: teams ? 5 : 1,
        art: file?.size ? await uploadImage(file, true) : "",
      });
      go("Session", result.id);
    } catch (e) {
      setError(message(e));
    } finally {
      save(false);
    }
  }
  return (
    <form className="panel stack" onSubmit={create}>
      <h1>New session</h1>
      <label>
        Community
        <select
          value={cid}
          onChange={(e) => {
            choose(e.target.value);
            setGame(clubs.find((c) => c.id === e.target.value)!.games[0]);
            setTeams(false);
          }}
        >
          {clubs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Event name
        <input name="name" minLength={3} maxLength={72} required />
      </label>
      <label>
        Game
        <select
          value={game}
          onChange={(e) => {
            setGame(e.target.value);
            setTeams(false);
          }}
        >
          {club.games.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </label>
      {teamGame(game) && (
        <label>
          <input type="checkbox" checked={teams} onChange={(e) => setTeams(e.target.checked)} />
          5v5 team tournament · single elimination
        </label>
      )}
      {!teams && (
        <label>
          Format
          <select name="format">
            <option>Single elimination</option>
            <option>Round robin</option>
            <option>Casual</option>
          </select>
        </label>
      )}
      <label>
        <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} />
        Online session
      </label>
      {online ? (
        <label>
          Private lobby details
          <input key="lobby" name="lobby" required maxLength={300} />
        </label>
      ) : (
        <label>
          Venue
          <input key="venue" name="venue" maxLength={160} required />
        </label>
      )}
      <div className="row">
        <label>
          Starts · local time
          <input name="start" type="datetime-local" required />
        </label>
        <label>
          Ends · local time
          <input name="end" type="datetime-local" required />
        </label>
      </div>
      <label>
        Entry fee (₱) · paid outside Lobby
        <input type="number" name="fee" defaultValue={0} min={0} max={1000000} step="0.01" inputMode="decimal" required />
      </label>
      {!teams && (
        <label>
          <input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} />
          Fixed capacity
        </label>
      )}
      {teams || fixed ? (
        <label>
          Maximum {teams ? "teams" : "players"}
          <input
            type="number"
            name="capacity"
            min={teams ? 2 : 1}
            max={1024}
            defaultValue={16}
            required
          />
        </label>
      ) : (
        <div className="row">
          <label>
            Venue setups
            <input name="setups" type="number" defaultValue={1} min={0} max={64} required />
          </label>
          <label>
            Players per setup
            <input type="number" name="ratio" min={1} max={32} defaultValue={4} required />
          </label>
        </div>
      )}
      <label>
        <input type="checkbox" checked={stamp} onChange={(e) => setStamp(e.target.checked)} />
        Enable Passport stamp
      </label>
      {stamp && (
        <label>
          Custom stamp · optional JPG or PNG, at least 512px on each side
          <CropInput name="art" />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={working || busy} className="primary">
        Publish session
      </button>
    </form>
  );
}

function Detail(props: LiveProps & { session: LiveSession }) {
  const { session: s, state, uid, send, busy } = props;
  const organizer = isOrganizer(state, uid, s),
    club = state.clubs.find((c) => c.id === s.clubId);
  const mine = s.rsvps.find((r) => r.userId === uid);
  const occupied = count(s);
  const [pledge, offer] = useState(false);
  const [share, setShare] = useState<"idle" | "copied" | "manual">("idle");
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setShare("copied");
    } catch {
      setShare("manual");
    }
  }
  useEffect(() => {
    const target = window.location.hash.split("/")[2];
    if (!["checkin", "stations", "stamp"].includes(target)) return;
    const el = document.getElementById("tool-" + target);
    if (el instanceof HTMLDetailsElement) el.open = true;
    el?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <>
      <div className="event-path">
        <button className="text-button" onClick={() => go("Discover")}>
          Discover
        </button>{" "}
        /{" "}
        <button className="text-button" onClick={() => go("Club", s.clubId)}>
          {club?.name}
        </button>{" "}
        / <strong>{s.name}</strong>
      </div>
      <img className="live-banner" src={"/lobby/" + gameBanners[s.game]} alt="" />
      <div className="row">
        <h1>{s.name}</h1>
        <button onClick={copyLink} aria-live="polite">
          {share === "copied" ? "Link copied" : "Copy link"}
        </button>
        {share === "manual" && (
          <input
            aria-label="Session link"
            readOnly
            value={location.href}
            onFocus={(event) => event.currentTarget.select()}
          />
        )}
      </div>
      <div className="row">
        <button onClick={() => go("Club", s.clubId)}>{club?.name}</button>
        {s.game} · {s.format}
      </div>
      <p>
        {date(s.start)} – {date(s.end)} · {s.venue} · {s.fee ? "₱" + s.fee : "Free"}
      </p>
      {s.lobby && <p className="panel">Private lobby · {s.lobby}</p>}
      <section className="panel stack">
        <strong>
          {occupied} / {s.capacity} {s.teamSize > 1 ? "teams" : "spots filled"} ·{" "}
          {s.rsvps.filter((r) => r.status === "waitlist").length} waiting
        </strong>
        <progress
          max={Math.max(1, s.capacity)}
          value={occupied}
          aria-label={s.teamSize > 1 ? "Teams registered" : "Spots filled"}
          aria-valuetext={occupied + " of " + s.capacity}
        />
        {s.teamSize === 1 &&
          (mine ? (
            <div className="row">
              <b>
                {mine.checkedIn ? "Checked in" : mine.status === "waitlist" ? "Waitlisted" : "Going"}
              </b>
              {mine.paid && "Paid"}
              {!mine.checkedIn && s.end > Date.now() && (
                <button
                  disabled={busy}
                  onClick={() => void send({ type: "cancel", sessionId: s.id }).catch(() => {})}
                >
                  Cancel RSVP
                </button>
              )}
            </div>
          ) : s.end > Date.now() ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void send({
                  type: "rsvp",
                  sessionId: s.id,
                  setup: pledge
                    ? {
                        platform: f.get("platform"),
                        display: f.get("display"),
                        controllers: Number(f.get("controllers")),
                      }
                    : undefined,
                }).catch(() => {});
              }}
            >
              {!s.online && (
                <label>
                  <input type="checkbox" checked={pledge} onChange={(e) => offer(e.target.checked)} />
                  I’m bringing a setup
                </label>
              )}
              {pledge && (
                <div className="row">
                  <label>
                    Platform
                    <input name="platform" required />
                  </label>
                  <label>
                    Display
                    <input name="display" required />
                  </label>
                  <label>
                    Controllers
                    <input type="number" min={0} max={4} defaultValue={2} name="controllers" required />
                  </label>
                </div>
              )}
              <button disabled={busy} className="primary">
                {occupied >= s.capacity ? "Join waitlist" : "RSVP"}
              </button>
            </form>
          ) : (
            <p>Session ended</p>
          ))}
        <div className="row">
          {s.rsvps
            .filter((r) => r.status === "going")
            .map((r) => (
              <button key={r.userId} onClick={() => go("Player", r.userId)}>
                {state.profiles[r.userId]?.name}
              </button>
            ))}
        </div>
      </section>
      {s.teamSize > 1 && <LiveSocial {...props} view="Teams" />}
      <LiveCompetition {...props} organizer={organizer} />
    </>
  );
}
