"use client";

import { PlayerPhoto } from "./player-photo";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import "./motion.css";
import { fighters } from "./fighters";
import { Stamp } from "./stamp";
import { MobileEventFrame } from "./mobile-event-frames";
import MobileSocialFrames, { isMobileSocialScreen, useSocialFrames } from "./mobile-social-frames";
import { WebAccount, WebActivity, WebDashboard, WebDiscoverActions, WebFriends, WebMatchRoom, WebProfile, WebRankings } from "./web-frames";

const melee = "Super Smash Bros. Melee";
const mlbb = "Mobile Legends: Bang Bang";
const fighterGames = fighters.map(({ game }) => game);
const games = [melee, "Tekken 8", "Street Fighter 6", "Counter-Strike 2", "Valorant", mlbb, ...fighterGames];
const gameLabel = (game: string) => game === melee ? "Melee" : game === mlbb ? "MLBB" : fighters.find(entry => entry.game === game)?.label ?? game;
const searchable = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const fightClub = "Manila Fight Club";
const clubs = [
  { name: "PUP Melee", games: [melee], members: 142 },
  { name: "Manila Melee", games: [melee], members: 168 },
  { name: "Manila Tekken", games: ["Tekken 8", "Street Fighter 6"], members: 214 },
  { name: "PUP Esports Guild", games: [mlbb, "Valorant", "Counter-Strike 2"], members: 96 },
  { name: fightClub, games: fighterGames, members: 127 },
];
type Session = { name: string; game: string; host: string; venue: string; date: string; capacity: number; format: string; full: boolean; day?: string; time?: string; location?: string; count?: number; fee?: number; description?: string };
const initialSessions: Session[] = [
  { name: "Friday Weekly #12", game: melee, host: "PUP Melee", venue: "Sta. Mesa", location: "PUP Main Bldg, Rm 301", date: "Fri, Nov 6 · 6:00 PM", day: "06", time: "6:00 – 10:00 PM", count: 18, capacity: 24, fee: 100, format: "Round robin pools → Top 8", full: false, description: "Weekly Melee at PUP: round robin pools into a top 8 bracket. Bring a setup if you can, CRTs especially. Beginners welcome; one station stays on casuals all night." },
  { name: "Netplay Night", game: melee, host: "Manila Melee", venue: "Online", location: "Slippi", date: "Sat, Nov 7 · 8:00 PM", day: "07", count: 22, capacity: 32, format: "Round robin", full: false },
  { name: "Tekken Tuesdays", game: "Tekken 8", host: "Manila Tekken", venue: "Makati", date: "Tue, Nov 10 · 7:00 PM", count: 9, capacity: 16, format: "Single elimination", full: false },
  { name: "Campus Clash", game: "Valorant", host: "PUP Esports Guild", venue: "Online", location: "Valorant", date: "Sat, Nov 14 · 1:00 PM", count: 12, capacity: 16, format: "Single elimination", full: false },
  { name: "Friday Weekly #13", game: melee, host: "PUP Melee", venue: "Sta. Mesa", location: "PUP Main Bldg, Rm 301", date: "Fri, Nov 13 · 6:00 PM", day: "13", count: 7, capacity: 24, format: "Round robin pools → Top 8", full: false },
  { name: "Beginner Casuals", game: melee, host: "PUP Melee", venue: "Sta. Mesa", location: "PUP Lagoon", date: "Sun, Nov 15 · 2:00 PM", day: "15", count: 11, capacity: 20, format: "Casual play", full: false },
  { name: "Counter-Strike 2 Community Cup", game: "Counter-Strike 2", host: "PUP Esports Guild", venue: "Online", date: "Sunday · 2:00 PM", capacity: 16, format: "Single elimination", full: false },
  { name: "Street Fighter 6 Casuals", game: "Street Fighter 6", host: "Manila Tekken", venue: "Makati", date: "Wednesday · 7:00 PM", capacity: 16, format: "Round robin", full: false },
  { name: "Valorant Premier Night", game: "Valorant", host: "PUP Esports Guild", venue: "Online", date: "Thursday · 8:00 PM", capacity: 16, format: "Single elimination", full: false },
  { name: "MLBB Campus Scrims", game: mlbb, host: "PUP Esports Guild", venue: "Online", date: "Sunday · 4:00 PM", capacity: 8, format: "Round robin", full: true },
  ...fighters.map(({ game, name, date, count }) => ({
    game, name, date, count, day: date.split(" ")[2], host: fightClub, venue: "Makati", location: "Manila Fight Club",
    capacity: 16, format: "Double elimination", full: false,
  })),
];

const tabs = ["Discover", "My sessions", "Friends", "Rankings", "Profile"] as const;
const navIcons = ["compass", "calendar", "friends", "trophy", "profile"];
const gameFilters = ["All games", melee, "Tekken 8", mlbb, "Valorant", "Street Fighter 6", "Counter-Strike 2", ...fighterGames, "In-person", "Online"];
const gameArt: Record<string, string> = {
  ...Object.fromEntries(fighters.map(({ game, art }) => [game, art])),
  [melee]: "melee.png",
  [mlbb]: "mlbb.png",
  "Tekken 8": "tekken-8.jpg",
  "Street Fighter 6": "street-fighter-6.jpg",
  "Counter-Strike 2": "counter-strike-2.png",
  Valorant: "valorant.jpg",
};
const gameBanners: Record<string, string> = {
  ...Object.fromEntries(fighters.map(({ game, banner }) => [game, banner])),
  [melee]: "melee-hero.png",
  [mlbb]: "mlbb-hero.png",
  "Tekken 8": "tekken-8-hero.png",
  "Street Fighter 6": "street-fighter-6-hero.jpg",
  "Counter-Strike 2": "counter-strike-2-hero.png",
  Valorant: "valorant-hero.png",
};
type Screen = (typeof tabs)[number] | "Community" | "Session details" | "RSVP" | "New session" |
  "Check-in" | "Station board" | "Generate bracket" | "Report score" | "Passport" | "Stamp QR" |
  "Scan stamp" | "Stamp collected" | "Teams" | "Create team" | "Team profile" | "Register team" |
  "Match room" | "Report team result" | "Player profile" | "Live dashboard" | "Station setup" |
  "Capacity" | "Format & stamp" | "Friends activity";

const frameIds: Record<Screen, string> = {
  Discover: "4:75 31:3384", Community: "4:223", "Session details": "4:334 32:3434", RSVP: "5:302",
  "Check-in": "5:374", "Station board": "5:518", "Report score": "6:421", Rankings: "6:497 33:3675",
  Profile: "6:685 33:4097", "Stamp QR": "18:651", "Scan stamp": "18:873", "Stamp collected": "18:897",
  Passport: "18:992 33:4097", "New session": "20:1237", Capacity: "20:1368", "Format & stamp": "20:1454",
  "Station setup": "21:1422", "Generate bracket": "21:1538", "My sessions": "23:1831",
  "Friends activity": "23:2046", Friends: "24:2077 34:4586", "Player profile": "24:2269",
  Teams: "27:2489 34:4586", "Create team": "27:2645", "Team profile": "27:2793", "Register team": "28:2655",
  "Match room": "28:2789 34:5003", "Report team result": "28:2957", "Live dashboard": "32:3709",
};

export default function Prototype({ onExit, layout = "mobile" }: { onExit: () => void; layout?: "mobile" | "web" }) {
  const [history, setHistory] = useState<Screen[]>(["Discover"]);
  const [sessions, setSessions] = useState(initialSessions);
  const [selected, setSelected] = useState(0);
  const [query, setQuery] = useState("");
  const [gameFilter, setGameFilter] = useState("All games");
  const [showSessions, setShowSessions] = useState(false);
  const [showClubs, setShowClubs] = useState(false);
  const [showAttendees, setShowAttendees] = useState(false);
  const [rsvps, setRsvps] = useState<Record<number, "Confirmed" | "Waitlisted">>({});
  const [pledged, setPledged] = useState<Record<number, boolean>>({});
  const [memberships, setMemberships] = useState<string[]>([]);
  const [club, setClub] = useState(clubs[0]);
  const [paid, setPaid] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);
  const [station, setStation] = useState("Free");
  const [stationNumber, setStationNumber] = useState(1);
  const [result, setResult] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [claims, setClaims] = useState<number[]>([]);
  const social = useSocialFrames();
  const [bracket, setBracket] = useState("");
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState({ fee: 0, name: "", game: melee, host: clubs[0].name, venue: "", date: "", capacity: 16, format: "Single elimination", full: false });
  const [sessionType, setSessionType] = useState("In-person");
  const [capacityType, setCapacityType] = useState("Setups");
  const [communityTab, setCommunityTab] = useState("Sessions");
  const screen = history[history.length - 1];
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Animate the existing screen without remounting forms or changing focus.
    const entry = main.current?.animate([{ opacity: 0.4 }, { opacity: 1 }], {
      duration: 165, easing: "ease-out",
    });
    return () => entry?.cancel();
  }, [screen, layout]);
  const session = sessions[selected];
  const membership = memberships.includes(club.name);
  const going = Math.min(session.capacity, (session.count ?? (session.full ? session.capacity : 0)) + Number(rsvps[selected] === "Confirmed"));
  const visibleSessions = sessions.filter((entry) => {
    const matchesGame = gameFilter === "All games" || gameFilter === entry.game ||
      (gameFilter === "In-person" && entry.venue !== "Online") || (gameFilter === "Online" && entry.venue === "Online");
    return matchesGame && searchable([entry.name, entry.game, gameLabel(entry.game), entry.host, entry.venue].join(" ")).includes(searchable(query.trim()));
  });

  function go(next: Screen) {
    setNotice("");
    window.scrollTo(0, 0);
    setHistory((previous) => [...previous, next]);
  }

  function openSession(index: number) {
    setSelected(index);
    setShowAttendees(false);
    go("Session details");
  }

  function sessionStamp(entry: (typeof initialSessions)[number]) {
    return {
      game: gameLabel(entry.game),
      title: entry.name.replace(/^Friday /, ""),
      date: entry.date.split(" · ")[0].replace(/^[A-Z][a-z]{2}, /, ""),
      art: gameArt[entry.game] ?? "gamepad.svg",
    };
  }

  function addSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSessions([...sessions, {
      ...draft,
      format: String(data.get("format")),
    }]);
    openSession(sessions.length);
  }

  function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (data.get("first") === data.get("second")) {
      setNotice("Enter a winning score.");
      return;
    }
    setResult(`${data.get("first")}–${data.get("second")}`);
    setConfirmed(false);
    setNotice("Score reported. Waiting for confirmation.");
  }

  function saveRsvp(bringSetup: boolean) {
    setPledged(previous => ({ ...previous, [selected]: bringSetup }));
    setRsvps(previous => ({ ...previous, [selected]: session.full ? "Waitlisted" : "Confirmed" }));
    go("Session details");
  }

  function cancelRsvp() {
    setRsvps(previous => {
      const next = { ...previous };
      delete next[selected];
      return next;
    });
    go("Session details");
  }

  function claimStamp() {
    if (claims.includes(selected)) {
      go("Passport");
      return;
    }
    setClaims(previous => previous.includes(selected) ? previous : [selected, ...previous]);
    go("Stamp collected");
  }

  function confirmScore() {
    setConfirmed(true);
    setNotice("Score confirmed.");
  }

  const action = (label: string, handler: () => void, primary = false) =>
    <button className={primary ? "primary" : "secondary"} type="button" onClick={handler}>{label}</button>;

  const stepIndicator = (step: number, label: string) => (
    <div className="wizard-progress">
      <p>Step {step} of 3 · {label}</p>
      <progress max={3} value={step} aria-label="New session progress" />
    </div>
  );

  const icon = (name: string, size = 20) => <img src={`/lobby/ui/${name}.svg`} width={size} height={size} alt="" />;

  const sessionList = (items: typeof sessions, calendarCards = false) => items.map((entry) => (
    <button className={`session-card${calendarCards ? " calendar-card" : ""}`} type="button" key={sessions.indexOf(entry)} onClick={() => openSession(sessions.indexOf(entry))}>
      {calendarCards && entry.day ? <span className="calendar-date">NOV<strong>{entry.day}</strong></span> :
      <img src={`/lobby/${gameArt[entry.game] ?? "gamepad.svg"}`} alt="" width={52} height={52} />
      }
      <div className="session-card-copy">
        {!calendarCards && <span className="session-badge">{entry.venue === "Online" ? "Online" : "In-person"}</span>}
        <strong>{entry.name}</strong>
        <span>{!calendarCards && icon("calendar", 14)}{calendarCards ? `${entry.date.split(" · ").at(-1)} · ${entry.location ?? entry.venue}` : entry.date}</span>
        {!calendarCards && <span>{icon("pin", 14)}{entry.host} · {entry.venue === "Online" ? entry.location ?? entry.venue : entry.venue}</span>}
        <span className="session-attendance">{!calendarCards && icon("friends", 14)}{entry.count ?? (entry.full ? entry.capacity : 0)}/{entry.capacity} {entry.game === "Valorant" ? "teams" : "going"}{calendarCards && entry.name === "Friday Weekly #12" && " · 2 setups needed"}{calendarCards && entry.name === "Friday Weekly #13" && " · 5 setups needed"}</span>
      </div>
      {calendarCards && icon("chevron", 18)}
    </button>
  ));

  const scoreForm = (
    <form className="prototype-form" onSubmit={report}>
      <div className="prototype-row">
        <label>{screen === "Report team result" ? "Your maps" : "Your score"}<input name="first" type="number" min="0" max="9" required /></label>
        <label>Opponent<input name="second" type="number" min="0" max="9" required /></label>
      </div>
      <button className="primary">Submit score</button>
    </form>
  );

  const step = screen === "New session" ? 1 : screen === "Capacity" ? 2 : 3;
  const submitDetails = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const date = new Date(String(data.get("date")));
        const game = String(data.get("game"));
        setDraft({
          ...draft, fee: Number(data.get("fee")), name: String(data.get("name")), game,
          host: clubs.find((community) => community.games.includes(game))?.name ?? "Demo organizer",
          venue: sessionType === "Online" ? "Online" : String(data.get("venue")),
          date: new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" }).format(date),
        });
        go("Capacity");
      };
  const submitCapacity = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const capacity = capacityType === "Fixed number" ? Number(data.get("capacity")) : Number(data.get("players")) * Number(data.get("setups"));
        setDraft({ ...draft, capacity });
        go("Format & stamp");
      };
  const wizard = {
    step: stepIndicator(step, ["Details", "Capacity", "Format & stamp"][step - 1]),
    submit: step === 1 ? submitDetails : step === 2 ? submitCapacity : addSession,
    next: <button className="primary">{["Next: Capacity", "Next: Format & stamp", "Publish session"][step - 1]}</button>,
    details: <><label>Session name<input name="name" defaultValue={draft.name} placeholder="Friday Weekly #13" required /></label>
        <label>Game<select name="game" defaultValue={draft.game}>{games.map((game) => <option key={game}>{game}</option>)}</select></label>
        <small>Type</small><div className="segmented">{["In-person", "Online"].map((type) => (
          <button key={type} type="button" aria-pressed={type === sessionType} onClick={() => setSessionType(type)}>{type}</button>
        ))}</div></>,
    venue: <label>{sessionType === "Online" ? "Lobby details" : "Venue"}<input name="venue" placeholder={sessionType === "Online" ? "Lobby link" : "PUP Main Bldg, Rm 301"} required /></label>,
    capacity: <div className="segmented">{["Setups", "Fixed number"].map((type) => (
          <button key={type} type="button" aria-pressed={type === capacityType} onClick={() => setCapacityType(type)}>{type}</button>
        ))}</div>,
    fixed: capacityType === "Fixed number",
    format: <label>Format<select name="format"><option>Single elimination</option><option>Round robin</option></select></label>,
    claims: <label>Claims close<select defaultValue="2 hours after the session ends"><option>2 hours after the session ends</option><option>At session end</option></select></label>,
  };
  const web = layout === "web";
  const back = () => history.length > 1 ? setHistory(history.slice(0, -1)) : onExit();
  const openPlayer = () => { social.setPlayer("kai"); go("Player profile"); };
  let content: ReactNode;
  switch (screen) {
    case "Discover":
      content = <>
        <div className="discover-top">
          <div className="discover-heading discover-web-title">{web && <h1>Discover</h1>}<p>Sessions and communities near Sta. Mesa, Manila</p></div>
          <label className="prototype-search"><span className="visually-hidden">Search games, communities, sessions</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search games, clubs, sessions" /></label>
          {web && <WebDiscoverActions onProfile={() => go("Profile")} />}
        </div>
        <div className="filter-strip" aria-label="Filter by game">{gameFilters.map((game) => (
          <button key={game} type="button" aria-pressed={gameFilter === game} onClick={() => setGameFilter(game)}>{gameLabel(game)}</button>
        ))}</div>
        <div className="discover-columns">
          <div className="discover-section">
            <div className="section-heading"><h2>Sessions near you</h2><button className="text-button" type="button" aria-expanded={showSessions} onClick={() => setShowSessions(!showSessions)}>{showSessions ? "See fewer" : "See all"}</button></div>
            <div className="discover-cards" data-expanded={showSessions || gameFilter !== "All games" || !!query.trim()}>{visibleSessions.length ? sessionList(visibleSessions) : <p>No matching sessions.</p>}</div>
            <div className="section-heading"><h2>Communities to join</h2><button className="text-button" type="button" aria-expanded={showClubs} onClick={() => setShowClubs(!showClubs)}>{showClubs ? "See fewer" : "See all"}</button></div>
            <div className="discover-clubs" data-expanded={showClubs}>
              {clubs.map((community) => <div className="community-row" key={community.name} data-club={community.name}>
                <span className="community-art">{icon("profile", 22)}<img src={`/lobby/${gameBanners[community.games[0]]}`} alt="" /></span>
                <span><strong>{community.name}</strong><small>{community.games.slice(0, community.name === "PUP Esports Guild" && layout === "mobile" ? 2 : 1).map(gameLabel).join(", ")} · {community.members}&nbsp;members</small></span>
                <button className="secondary" type="button" aria-label={`Join ${community.name}`} onClick={() => { setClub(community); setCommunityTab("Sessions"); go("Community"); }}>Join</button>
              </div>)}
            </div>
          </div>
          <aside className="discover-aside">
            <div className="session-card"><small>Your next session</small><strong>Netplay Night</strong><p>Sat, Nov 7 · 8:00 PM · Slippi</p>{action("View session", () => openSession(1))}</div>
            <WebActivity compact onOpen={() => go("Friends activity")} onEvent={() => openSession(1)} />
          </aside>
        </div>
      </>;
      break;
    case "Community":
      content = <><div className="community-cover">{icon("image", 24)}</div>
        <div className="community-identity"><span className="community-art">{icon("profile", 24)}</span><div><h2>{club.name}</h2><p>{(club.name === fightClub ? club.games.map(gameLabel) : club.games).join(" · ")}{club.name === "PUP Melee" ? " · Sta. Mesa" : ""}</p><p>{club.members} members · Open to join</p></div></div>
        {action(membership ? "Leave community" : "Join community", () => setMemberships(membership ? memberships.filter((name) => name !== club.name) : [...memberships, club.name]), true)}
        <div className="community-tabs">{["Sessions", "Leaderboard", "Members", "About"].map((tab) => (
          <button key={tab} type="button" aria-pressed={communityTab === tab} onClick={() => setCommunityTab(tab)}>{tab}</button>
        ))}</div>
        {communityTab === "Sessions" && <><h2>Upcoming sessions</h2>{sessionList(sessions.filter((entry) => entry.host === club.name), true)}</>}
        {communityTab === "Leaderboard" && action("View rankings", () => go("Rankings"))}
        {communityTab === "Members" && <><h2>Members</h2>{action("Alex Reyes", () => go("Player profile"))}</>}
        {communityTab === "About" && <p>Local weeklies, casuals and brackets.</p>}</>;
      break;
    case "Session details":
      content = <>
        <div className="session-breadcrumb"><button className="text-button" type="button" onClick={() => setHistory(["Discover"])}>Discover</button> / <button className="text-button" type="button" onClick={() => { setClub(clubs.find(({ name }) => name === session.host) ?? clubs[0]); setCommunityTab("Sessions"); go("Community"); }}>{session.host}</button> / <strong>{session.name}</strong></div>
        <div className="session-detail-layout">
          <div className="session-left">
          <div className="session-hero">{gameBanners[session.game] ? <img src={`/lobby/${gameBanners[session.game]}`} alt="" /> : <span className="wireframe-image">{icon("image", 24)}</span>}</div>
          <div className="session-overview">
            <span className="session-badge">{session.venue === "Online" ? "Online" : "In-person"} · {gameLabel(session.game)}</span>
            <h2>{session.name}</h2><p className="session-host">{icon("profile", 20)} Hosted by {session.host}</p>
            <div className="session-facts">
              <div className="session-meta"><span>{icon("calendar")}</span><div>{session.time ? "Fri, Nov 6, 2026" : session.date}{session.time && <small>{session.time}</small>}</div></div>
              <div className="session-meta"><span>{icon("pin")}</span><div>{session.location ?? session.venue}{session.location && <small>{session.venue === "Sta. Mesa" ? "Sta. Mesa, Manila" : session.venue}</small>}</div></div>
              {!!session.fee && <div className="session-meta"><span>{icon("ticket")}</span><div>₱{session.fee} entry<small>Pay via GCash or cash at the door</small></div></div>}
            </div>
            {session.description && <div className="session-about"><h3>About</h3><p>{session.description}</p></div>}
          </div>
          <div className="session-going">
            <div className="section-heading"><h3>Who’s going{layout === "web" && going > 0 ? ` · ${going}` : ""}</h3>{going > 0 && <button className="text-button" type="button" aria-expanded={showAttendees} onClick={() => setShowAttendees(!showAttendees)}>{showAttendees ? "Show fewer" : "See all"}</button>}</div>
            <div className="attendees">{["kai", "migs", "bea", "rj", "paolo", "jun", "ally", "tonio", "cris"].slice(0, Math.min(going, showAttendees || web ? 9 : 6)).map((name) => <span className="attendee" key={name}><PlayerPhoto name={name} /><small>{name}</small></span>)}
              {going > (showAttendees || web ? 9 : 6) && <small>+{going - (showAttendees || web ? 9 : 6)} more</small>}
            </div>
          </div>
          </div>
          <div className="session-right">
          <div className="detail-panel session-spots">
            <div className="session-spot-data">
              <strong>Spots filled <span>{going} / {session.capacity}</span></strong>
              <progress max={session.capacity} value={going} aria-label="Spots filled" />
              {selected === 0 && <p>{icon("monitor", 16)} 6 setups pledged · 4 players per setup</p>}
              <p>{icon("friends", 16)} {session.full ? "Waitlist open" : "Waitlist: 0 · spots open"}</p>
            </div>
            <label className="prototype-check desktop-pledge"><input type="checkbox" checked={!!pledged[selected]} onChange={(event) => setPledged({ ...pledged, [selected]: event.target.checked })} /> <span>I’m bringing a setup<small>{session.game === melee ? "GameCube + CRT" : session.game === mlbb ? "Mobile" : "PC + monitor"} · adds 4 spots</small></span></label>
            <div className="session-rsvp">
              {rsvps[selected] && <p>{rsvps[selected]}{pledged[selected] ? " · Setup pledged" : ""}</p>}
              {action(rsvps[selected] ? "Manage RSVP" : session.full ? "Join waitlist" : "RSVP", () => go("RSVP"), true)}
              <small>Bringing a setup adds 4 spots</small>
            </div>
          </div>
          <aside className="session-extras">
            <div className="detail-panel session-stamp-preview">
              <div className="passport-stamps"><Stamp {...sessionStamp(session)} /></div>
              <div><strong>Event stamp</strong><p>Scan the QR at the venue to add it to your Passport.</p></div>
            </div>
            {session.venue !== "Online" && <div className="detail-panel venue-panel">
              {icon("pin", 24)}
              <div><strong>{session.location ?? session.venue}</strong>
                {session.location && session.location !== session.venue && <p>{session.venue}</p>}
              </div>
            </div>}
          </aside>
          </div>
        </div>
        <details className="demo-session-tools"><summary>Manage session</summary><div className="prototype-grid">
          {action("Check-in", () => go("Check-in"))}{action("Station board", () => go("Station board"))}
          {action("Bracket", () => go("Generate bracket"))}{action("Report score", () => go("Report score"))}
          {action("Stamp QR", () => go("Stamp QR"))}{action("Scan stamp", () => go("Scan stamp"))}
          {action("Live dashboard", () => go("Live dashboard"))}{action("Station setup", () => go("Station setup"))}
        </div></details></>;
      break;
    case "RSVP":
      content = <><p>{session.name}</p>
        <label className="prototype-check"><input type="checkbox" checked={!!pledged[selected]} onChange={(event) => setPledged({ ...pledged, [selected]: event.target.checked })} /> Bring a setup</label>
        {pledged[selected] && <div className="prototype-form detail-panel">
          <label>Platform<select defaultValue="PC"><option>PC</option><option>PlayStation 5</option><option>GameCube</option></select></label>
          <label>Display<select defaultValue="Monitor"><option>Monitor</option><option>CRT TV</option></select></label>
          <label>Controllers<input type="number" min="0" max="4" defaultValue="2" /></label>
          <p>Bringing a setup adds 4 spots.</p>
        </div>}
        {action(session.full ? "Join waitlist" : "Confirm RSVP", () => saveRsvp(!!pledged[selected]), true)}
        {rsvps[selected] && action("Cancel RSVP", cancelRsvp)}
      </>;
      break;
    case "New session":
    case "Capacity":
    case "Format & stamp":
      break;
    case "Check-in":
      content = <><p>{session.name}</p><div className="session-card"><strong>Demo player</strong><span>{checkedIn ? "Checked in" : "Awaiting check-in"} · {paid ? "Paid" : "Unpaid"}</span></div>
        {action(checkedIn ? "Undo check-in" : "Check in player", () => setCheckedIn(!checkedIn), true)}
        {action(paid ? "Mark as unpaid" : "Mark as paid", () => setPaid(!paid))}</>;
      break;
    case "Station board":
      content = <><div className="session-card"><strong>Station {String(stationNumber).padStart(2, "0")}</strong><span>{station}</span></div>
        <div className="prototype-grid">{["Free", "Called", "In use", "Casuals"].map((status) => <div key={status}>{action(status, () => setStation(status), status === station)}</div>)}</div></>;
      break;
    case "Station setup":
      content = <form className="prototype-form" onSubmit={(event) => {
        event.preventDefault();
        setStationNumber(Number(new FormData(event.currentTarget).get("number")));
        go("Station board");
      }}>
        <label>Station number<input name="number" type="number" min="1" max="64" defaultValue={stationNumber} required /></label>
        <button className="primary">Assign station</button>
      </form>;
      break;
    case "Live dashboard":
      content = <><h2>{session.name}</h2>
        <div className="session-card"><strong>Attendance</strong><span>{checkedIn ? "1 checked in" : "0 checked in"} · {paid ? "1 paid" : "0 paid"}</span></div>
        <div className="session-card"><strong>Station {String(stationNumber).padStart(2, "0")}</strong><span>{station}</span></div>
        <div className="session-card"><strong>Match result</strong><span>{result ? `${result} · ${confirmed ? "Confirmed" : "Pending"}` : "Awaiting report"}</span></div>
        {action("Manage check-in", () => go("Check-in"), true)}
        {action("Station board", () => go("Station board"))}</>;
      break;
    case "Generate bracket":
      content = <>{bracket && <div className="session-card"><strong>{bracket}</strong><span>Demo player vs. Alex Reyes</span></div>}
        {action("Generate single elimination", () => setBracket("Single elimination"), true)}
        {action("Generate round robin", () => setBracket("Round robin"))}
        {bracket && action("Call match to station", () => { setStation("Called"); go("Station board"); })}</>;
      break;
    case "Report score":
      content = <>{scoreForm}{result && <p>Result {result} · {confirmed ? "Confirmed" : "Pending"}</p>}{result && !confirmed && action("Confirm as opponent", confirmScore)}</>;
      break;
    case "Rankings":
      content = <><p>{club.name} · {gameLabel(club.games[0])}</p>
        <p>Elo rating updates after each confirmed result.</p>
        <table className="ranking-table">
          <thead><tr><th scope="col">#</th><th scope="col">Player</th><th scope="col">Rating</th><th scope="col">W–L</th></tr></thead>
          <tbody>{["Alex Reyes", "Jamie Cruz", "Demo player"].map((name, index) => <tr key={name}>
            <td>{index + 1}</td><th scope="row">{name}</th>
            <td>{index === 2 && confirmed ? 1516 : [1624, 1562, 1500][index]} Elo</td><td>{["31–11", "26–12", confirmed ? "1–0" : "0–0"][index]}</td>
          </tr>)}</tbody>
        </table></>;
      break;
    case "Profile":
      content = <><div className="detail-panel"><h2>Demo player</h2><p>Metro Manila · Tekken 8</p>
        <div className="profile-stats"><span><strong>{Object.keys(rsvps).length}</strong> Sessions</span><span><strong>{confirmed ? 1 : 0}</strong> Matches</span><span><strong>{claims.length}</strong> Stamps</span></div>
        {action("Passport", () => go("Passport"), true)}</div>
        <h2>In-game IDs</h2><div className="session-card"><strong>Tekken 8</strong><span>demo_player</span></div>
        <h2>Ratings</h2>{action(`Tekken 8 · ${confirmed ? 1516 : 1500} Elo`, () => go("Rankings"))}
        <h2>Most played with</h2>{action("Alex Reyes", () => go("Player profile"))}{action("Sign out", onExit)}</>;
      break;
    case "Stamp QR":
      content = <><p>{session.name} · Organizer view</p><div className="detail-panel stamp-qr-panel">
        <div className="passport-stamps"><Stamp {...sessionStamp(session)} /></div>
        <h2>Scan to collect your stamp</h2><p>Open Lobby → Scan stamp</p>{action("Preview scan", () => go("Scan stamp"), true)}</div>
        <div className="detail-panel"><strong>{claims.includes(selected) ? 1 : 0}</strong><p>Stamps collected</p></div></>;
      break;
    case "Scan stamp":
      content = <><p>{session.name}</p><div className="camera-preview"><img src="/lobby/ui/viewfinder.svg" alt="" /><span>Camera preview</span></div>
      {action(claims.includes(selected) ? "Already in your Passport" : "Simulate scan", claimStamp, true)}</>;
      break;
    case "Stamp collected":
      content = <><div className="passport-stamps"><Stamp {...sessionStamp(session)} /></div>
        <h2>{session.name}</h2><p>Your event stamp is now in your Passport.</p>{action("Open Passport", () => go("Passport"), true)}</>;
      break;
    case "Passport":
      content = <><div className="detail-panel"><h2>Collected stamps</h2>
        <p>{claims.length ? `${claims.length} event stamp${claims.length === 1 ? "" : "s"} collected` : "Attend an event and scan its stamp to start collecting."}</p>
        <p>Next badge at 5</p><progress value={claims.length} max={5} aria-label="Passport badge progress" /></div>
        {claims.length > 0 && <div className="passport-stamps">{claims.map((index) => (
          <Stamp key={index} {...sessionStamp(sessions[index])} />
        ))}</div>}
        {action("Scan stamp", () => go("Scan stamp"), true)}</>;
      break;

  }

  const activeTab = tabs.includes(screen as typeof tabs[number]) ? screen
    : isMobileSocialScreen(screen) ? "Friends"
    : screen === "Passport" ? "Profile"
    : ["Station board", "Live dashboard", "Station setup", "Check-in", "Generate bracket"].includes(screen) ? "My sessions"
    : history[0];
  const compactHeaders: Partial<Record<Screen, string>> = {
    RSVP: "Session", "Check-in": "Check-in", "Station board": "Stations", "Report score": "Report result",
    "Stamp QR": "Event stamp", "Scan stamp": "Scan stamp", Passport: "Passport",
    "New session": "New session", Capacity: "New session", "Format & stamp": "New session",
    "Station setup": "Set up stations", "Generate bracket": "Generate bracket",
  };
  const compactTitle = !web && compactHeaders[screen];
  let customHeader = !web && ["Rankings", "Profile", "Stamp collected"].includes(screen);
  if (!web || ["New session", "Capacity", "Format & stamp"].includes(screen)) {
    content = <MobileEventFrame wizard={wizard} screen={screen} session={session} stampCount={claims.length} going={going} checkedIn={checkedIn}
      paid={paid} stationNumber={stationNumber} station={station} onNavigate={go}
      actions={{ rsvpStatus: rsvps[selected], pledged: !!pledged[selected], saveRsvp, cancelRsvp,
        togglePaid: () => setPaid(previous => !previous), toggleCheckIn: () => setCheckedIn(previous => !previous),
        report, result, confirmed, confirmScore, claimStamp, alreadyClaimed: claims.includes(selected),
        banner: gameBanners[session.game], stampArt: sessionStamp(session).art, stamps: claims.map(index => sessionStamp(sessions[index])), signOut: onExit,
        assignStation: (number: number) => { setStationNumber(number); go("Station board"); },
        startBracket: setBracket, bracket, setStation }}>{content}</MobileEventFrame>;
  }
  if (isMobileSocialScreen(screen)) {
    customHeader = true;
    content = <MobileSocialFrames screen={screen} social={social} go={go} onBack={back}
      sessions={sessions} initialSessionCount={initialSessions.length} gameArt={gameArt} rsvps={rsvps} openSession={openSession} selectSession={setSelected} />;
  }
  if (web) {
    switch (screen) {
      case "Live dashboard":
        customHeader = true;
        content = <WebDashboard name={session.name} location={session.location ?? session.venue} checkedIn={checkedIn} capacity={going}
          station={station} stationNumber={stationNumber} result={result} confirmed={confirmed} stampCount={Number(claims.includes(selected))}
          onCheckIn={() => go("Check-in")} onSetup={() => go("Station setup")} onStamp={() => go("Stamp QR")} onReport={() => go("Report score")}
          onCall={(number) => { setStationNumber(number); setStation("Called"); }} />;
        break;
      case "Rankings":
        customHeader = true;
        content = <WebRankings community={club.name} game={club.games[0]} confirmed={confirmed} onCompare={openPlayer} />;
        break;
      case "Profile":
      case "Passport":
        customHeader = true;
        content = <WebProfile loggedSessions={Object.keys(rsvps).length} confirmed={confirmed} claims={claims.map(index => sessionStamp(sessions[index]))}
          team={social.team.name} passport={screen === "Passport"} onPassport={() => go(screen === "Passport" ? "Profile" : "Passport")} onScan={() => go("Scan stamp")}
          onTeams={() => go("Teams")} onPlayer={openPlayer} onRankings={() => go("Rankings")} onExit={onExit} />;
        break;
      case "Friends":
      case "Teams":
        content = <WebFriends requests={social.requests} accepted={social.accepted} team={social.team.name} onRequest={social.onRequest}
          onPlayer={openPlayer} onTeam={() => go("Team profile")} onCreate={() => go("Create team")} onEvent={() => openSession(1)} />;
        break;
      case "Match room":
        content = <WebMatchRoom team={social.team.name} ready={social.ready} veto={social.veto.length > 4 ? social.veto.at(-1)?.map ?? "" : ""}
          onReady={social.toggleReady} onVeto={social.vetoMap} onReport={() => go("Report team result")} />;
        break;
    }
  }

  return (
    <div className="prototype">
      {layout === "mobile" && <div className="frame-status" aria-hidden="true"><b>9:41</b><span><i /><i /><i /></span></div>}
      {!customHeader && <header className="prototype-header" data-screen={screen}>
        <button aria-label={history.length > 1 ? "Back" : undefined} className={history.length > 1 ? "text-button" : "lobby-wordmark"} type="button" onClick={() => history.length > 1 ? setHistory(history.slice(0, -1)) : onExit()}>{history.length > 1 ? icon("back", 20) : "Lobby"}</button>
        {compactTitle && <span className="context-title">{compactTitle}</span>}
        {compactTitle && screen === "Check-in" && <button type="button" className="text-button context-share" aria-label="Filter attendees" onClick={() => document.querySelector<HTMLInputElement>(".me-search input")?.focus()}>{icon("sliders", 22)}</button>}
        {compactTitle && screen === "Passport" && <button type="button" className="text-button context-share" aria-label="Copy Passport summary" onClick={async () => {
          try { await navigator.clipboard.writeText(`Lobby Passport: ${12 + claims.length} stamps`); setNotice("Passport summary copied."); }
          catch { setNotice("Could not copy Passport summary."); }
        }}>{icon("share", 22)}</button>}
        {screen === "Discover" && layout === "mobile" && <button className="text-button discover-bell" type="button" aria-label="View activity" onClick={() => go("Friends activity")}>{icon("bell", 24)}</button>}
        {(screen === "Session details" || screen === "Community") && <span className="context-title">{screen === "Session details" ? "Session" : "Community"}</span>}
        {(screen === "Session details" || screen === "Community") && <button className="text-button context-share" type="button" aria-label={screen === "Community" ? "Copy community details" : "Copy session details"} onClick={async () => {
          const details = screen === "Community" ? `${club.name} · ${(club.name === fightClub ? club.games.map(gameLabel) : club.games).join(", ")}` : `${session.name} · ${session.game} · ${session.date} · ${session.location ?? session.venue}`;
          try {
            await navigator.clipboard.writeText(details);
            setNotice("Details copied.");
          } catch {
            setNotice("Could not copy details.");
          }
        }}>{icon("share", 24)}</button>}
      </header>}
      <main ref={main} className="prototype-main" data-arrival={screen === "Passport" && history.at(-2) === "Stamp collected" || undefined} data-screen={screen} data-figma-frames={frameIds[screen]}>
        {(!customHeader || (!web && (screen === "Rankings" || screen === "Profile"))) && !compactTitle && !(web && screen === "Discover") && <h1 className={screen === "Discover" ? "discover-title" : ["Session details", "Community"].includes(screen) ? "visually-hidden" : undefined}>{({ "My sessions": "Sessions", "Friends activity": "Friends", Teams: "Friends", Capacity: "New session", "Format & stamp": "New session" } as Partial<Record<Screen, string>>)[screen] ?? screen}</h1>}
        {!web && (screen === "Rankings" || screen === "Profile") && <button type="button" className="frame-settings text-button" aria-label={screen === "Rankings" ? "Choose ranking filters" : "Edit in-game IDs"} onClick={() => {
          if (screen === "Rankings") document.querySelector<HTMLSelectElement>(".me-select-pills select")?.focus();
          else document.querySelector<HTMLButtonElement>(".me-heading button")?.click();
        }}>{icon("sliders", 22)}</button>}
        {content}
        {notice && <p role="status">{notice}</p>}
      </main>
      <nav className="prototype-nav" aria-label="Main navigation">
        <strong className="nav-wordmark">Lobby</strong>
        {tabs.map((tab, index) => <button type="button" key={tab} aria-current={activeTab === tab ? "page" : undefined} onClick={() => { setNotice(""); window.scrollTo(0, 0); setHistory([tab]); }}>
          <img src={`/lobby/ui/${navIcons[index]}.svg`} width={22} height={22} alt="" />{tab === "My sessions" ? "Sessions" : tab}
        </button>)}
        <button className="nav-create" type="button" onClick={() => go("New session")}>Create session</button>
        {web && <WebAccount onProfile={() => go("Profile")} />}
      </nav>
    </div>
  );
}
