"use client";

import { PlayerPhoto } from "./player-photo";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { stampArtwork } from "./stamp";
import "./mobile-social-frames.css";

type Member = { name: string; role: string; starter: boolean; invited?: boolean };
type Team = { id: string; name: string; tag: string; game: string; logo?: string; roster: Member[]; captain: boolean; rating: number; wins: number; losses: number; events: number };
type Veto = { map: string; pick: boolean; side: "us" | "them" };
type Registration = { starters: string[]; confirmed: string[]; sent: boolean };
type Result = { wins: [number, number]; mvp: string; confirmed: boolean };

const players = [
  { name: "kai", handle: "KAI#061", games: 34, versus: 41, note: "At Friday Weekly #12 now", role: "Duelist", rank: "Diamond 1" },
  { name: "migs", handle: "MIGS#37", games: 27, versus: 41, note: "Going to Netplay Night", role: "Sentinel", rank: "Gold 3" },
  { name: "bea", handle: "BEA#018", games: 19, versus: 17, note: "Played yesterday", role: "Initiator", rank: "Plat 2" },
  { name: "rj", handle: "RJ#118", games: 12, versus: 15, note: "Played Friday", role: "Duelist", rank: "Plat 1" },
  { name: "paolo", handle: "PAOLO#9", games: 9, versus: 10, note: "Plays Melee", role: "Flex", rank: "Gold 2" },
  { name: "tonio", handle: "TON#001", games: 8, versus: 8, note: "3 mutual friends", role: "Flex", rank: "Plat 1" },
  { name: "lance", handle: "LAN#897", games: 2, versus: 2, note: "Played you twice", role: "Flex", rank: "Gold 1" },
];

const roster: Member[] = [{ name: "shaun", role: "Controller", starter: true }, ...["kai", "bea", "migs", "rj", "tonio"].map((name) => ({
  name, role: players.find((player) => player.name === name)?.role ?? "Flex", starter: name !== "tonio",
}))];
const roles = ["Controller", "Duelist", "Initiator", "Sentinel", "Flex"];
const teamGames = ["Valorant", "Mobile Legends: Bang Bang", "Counter-Strike 2"];
const gameLabel = (game: string) => game === "Mobile Legends: Bang Bang" ? "MLBB" : game;
const seededTeams: Team[] = [
  { id: "knt", name: "Kanto Five", tag: "KNT", game: "Valorant", roster, captain: true, rating: 1420, wins: 9, losses: 4, events: 6 },
  { id: "gld", name: "Guild Gaming", tag: "GLD", game: "Mobile Legends: Bang Bang", roster, captain: false, rating: 1315, wins: 5, losses: 6, events: 4 },
];
const teamMapPools: Record<string, string[]> = {
  Valorant: ["Ascent", "Bind", "Haven", "Lotus", "Split"],
  "Counter-Strike 2": ["Mirage", "Inferno", "Nuke", "Ancient", "Anubis"],
  "Mobile Legends: Bang Bang": ["Game 1", "Game 2", "Game 3", "Game 4", "Game 5"],
};
const seededVeto: Veto[] = [
  { map: "Ascent", pick: false, side: "us" },
  { map: "Bind", pick: false, side: "them" },
  { map: "Haven", pick: true, side: "us" },
  { map: "Lotus", pick: true, side: "them" },
];
const emptyVeto: Veto[] = [];
const emptyStarters: string[] = [];
const mapsToWin = 2;

export function useSocialFrames() {
  const [requests, setRequests] = useState(["tonio", "lance"]);
  const [accepted, setAccepted] = useState<string[]>([]);
  const [pending, setPending] = useState<string[]>([]);
  const [player, setPlayer] = useState("kai");
  const [teams, setTeams] = useState(seededTeams);
  const [teamId, setTeamId] = useState("knt");
  const [registrations, setRegistrations] = useState<Record<string, Registration>>({});
  const [readyTeams, setReadyTeams] = useState<Record<string, boolean>>({ knt: true });
  const [vetoes, setVetoes] = useState<Record<string, Veto[]>>({ knt: seededVeto });
  const [results, setResults] = useState<Record<string, Result>>({});
  const team = teams.find((item) => item.id === teamId) ?? teams[0];
  const ready = readyTeams[team.id] ?? false;
  const veto = vetoes[team.id] ?? emptyVeto;
  const mapPool = teamMapPools[team.game] ?? teamMapPools.Valorant;
  const result = results[team.id];
  const registration = registrations[team.id];
  const opponents = team.game === "Valorant" ? { name: "Lagoon Lions", tag: "LGN" } : { name: "Metro Five", tag: "MTR" };
  const seriesMaps = [...veto.filter((item) => item.pick).map((item) => item.map), ...mapPool.filter((map) => !veto.some((item) => item.map === map))].slice(0, 3);

  function onRequest(name: string, accept: boolean) {
    setRequests((current) => current.filter((item) => item !== name));
    if (accept) setAccepted((current) => current.includes(name) ? current : [...current, name]);
  }

  function requestFriend(name: string) {
    setPending((current) => current.includes(name) ? current : [...current, name]);
  }

  function addTeam(fields: Pick<Team, "name" | "tag" | "game" | "logo" | "roster">) {
    const id = crypto.randomUUID();
    setTeams((current) => [...current, { ...fields, id, captain: true, rating: 1500, wins: 0, losses: 0, events: 0 }]);
    setTeamId(id);
  }

  function updateRoster(nextRoster: Member[]) {
    setTeams((current) => current.map((item) => item.id === team.id ? { ...item, roster: nextRoster } : item));
  }

  function register(starters: string[]) {
    setRegistrations((current) => ({
      ...current,
      [team.id]: { starters, confirmed: starters.filter((name) => name === "shaun" || (team.id === "knt" && ["kai", "bea"].includes(name))), sent: true },
    }));
  }

  function confirmStarters() {
    if (!registration) return;
    setRegistrations((current) => ({ ...current, [team.id]: { ...registration, confirmed: registration.starters } }));
  }

  function toggleReady() {
    setReadyTeams((current) => ({ ...current, [team.id]: !current[team.id] }));
  }

  function vetoMap(map: string) {
    if (!mapPool.includes(map)) return;
    setVetoes((current) => {
      const previous = current[team.id] ?? emptyVeto;
      if (previous.some((item) => item.map === map)) return current;
      const side = previous.length % 2 === 0 ? "us" : "them";
      return { ...current, [team.id]: [...previous, { map, side, pick: previous.length >= 2 }] };
    });
  }

  function reportResult(wins: [number, number], mvp: string) {
    setResults((current) => ({ ...current, [team.id]: { wins, mvp, confirmed: false } }));
  }

  function confirmResult() {
    if (!result || result.confirmed) return;
    const won = Number(result.wins[0] > result.wins[1]);
    setResults((current) => ({ ...current, [team.id]: { ...result, confirmed: true } }));
    setTeams((current) => current.map((item) => item.id === team.id
      ? { ...item, rating: item.rating + (won ? 16 : -16), wins: item.wins + won, losses: item.losses + (1 - won) }
      : item));
  }

  return { requests, accepted, pending, player, teams, team, ready, veto, mapPool, seriesMaps, opponents, result, registration,
    onRequest, requestFriend, setPlayer, setTeamId, addTeam, updateRoster, register, confirmStarters, toggleReady, vetoMap, reportResult, confirmResult };
}

const socialScreens = ["My sessions", "Friends activity", "Friends", "Player profile", "Teams", "Create team", "Team profile", "Register team", "Match room", "Report team result"] as const;
type OwnScreen = (typeof socialScreens)[number];
export type MobileSocialScreen = OwnScreen | "Scan stamp" | "Check-in" | "Station board" | "Stamp QR" | "New session" | "Session details";
export const isMobileSocialScreen = (screen: string): screen is OwnScreen => socialScreens.some((item) => item === screen);

type MobileSession = {
  name: string; game: string; host: string; venue: string; date: string; capacity: number; full: boolean;
  time?: string; location?: string; count?: number; fee?: number;
};

type SocialProps = {
  screen: string;
  go: (screen: MobileSocialScreen) => void;
  onBack: () => void;
  sessions: readonly MobileSession[];
  initialSessionCount: number;
  gameArt: Record<string, string>;
  rsvps: Record<number, "Confirmed" | "Waitlisted">;
  openSession: (index: number) => void;
  selectSession: (index: number) => void;
  social: ReturnType<typeof useSocialFrames>;
};

const socialIcon = (name: string, size = 20) => <img src={`/lobby/ui/${name}.svg`} width={size} height={size} alt="" />;

function Avatar({ name, size = 36, placeholder = "profile", src }: { name?: string; size?: number; placeholder?: "profile" | "image"; src?: string }) {
  return <span className={`social-avatar ${placeholder === "image" ? "social-avatar-image" : ""}`} style={{ width: size, height: size }}>
    {src ? <img className="social-avatar-art" src={src} alt="" /> : name && placeholder === "profile" ? <PlayerPhoto name={name} /> : socialIcon(placeholder, size >= 45 ? 24 : 18)}
  </span>;
}

function StampPreview({ kind, title = "Weekly #12", date = "Nov 6, 2026" }: { kind: "activity" | "scan" | "profile"; title?: string; date?: string }) {
  return <span role="img" className={`social-stamp social-stamp-${kind}`} aria-label={`${title} · ${date}`}>
    <span>{kind === "scan" ? socialIcon("social-scan-gamepad", 14) : <img {...stampArtwork(title === "Campus Clash" ? "valorant.jpg" : "melee.png", title)} alt="" />}</span>
  </span>;
}

function Button({ children, onClick, primary = false, disabled = false }: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return <button className={primary ? "primary social-button" : "secondary social-button"} type="button" onClick={onClick} disabled={disabled}>{children}</button>;
}

function Heading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="social-heading"><h2>{children}</h2>{action}</div>;
}

function SectionAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" className="social-section-action" onClick={onClick}>{children}</button>;
}

function DetailHeader({ title, back, share }: { title: string; back: () => void; share?: () => void }) {
  return <div className="social-detail-header">
    <button className="social-icon-button" type="button" aria-label="Back" onClick={back}>{socialIcon("back", 20)}</button>
    <h1>{title}</h1>
    {share && <button className="social-icon-button" type="button" aria-label="Copy details" onClick={share}>{socialIcon("share", 24)}</button>}
  </div>;
}

function MainHeader({ title, label, action }: { title: string; label: string; action: () => void }) {
  return <div className="social-main-header"><h1>{title}</h1><button className="social-icon-button" type="button" aria-label={label} onClick={action}>{socialIcon("social-plus", 24)}</button></div>;
}

function BottomAction({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return <div className="social-bottom-action">{children}{note && <p>{note}</p>}</div>;
}

function SharedTabs({ active, go }: Pick<SocialProps, "go"> & { active: OwnScreen }) {
  return <div className="social-tabs" aria-label="Friends sections">
    {([["Activity", "Friends activity"], ["Friends", "Friends"], ["Teams", "Teams"]] as const).map(([label, screen]) => (
      <button key={screen} type="button" aria-pressed={active === screen} onClick={() => go(screen)}>{label}</button>
    ))}
  </div>;
}

function PersonRow({ name, description, actions, size = 36 }: { name: string; description?: ReactNode; actions?: ReactNode; size?: number }) {
  return <div className="social-person-row"><Avatar name={name} size={size} /><span className="social-person-copy"><strong>{name}</strong>{description && <small>{description}</small>}</span>{actions}</div>;
}

function PlayerStrip({ names, profile, versus = false }: { names: string[]; profile: (name: string) => void; versus?: boolean }) {
  return <div className="social-player-strip">{names.map((name) => {
    const person = players.find((player) => player.name === name);
    return <button type="button" className="social-plain" key={name} onClick={() => profile(name)}>
      <Avatar name={name} size={52} /><strong>{name}</strong><small>{name === "shaun" ? 10 : versus ? person?.versus : person?.games} games</small>
    </button>;
  })}</div>;
}

const activities = [
  { name: "kai", text: " collected the Weekly #12 stamp", time: "2h ago", action: "stamp" },
  { name: "migs", text: " beat bea 2–1 in Winners R2", time: "3h ago · Friday Weekly #12", action: "gg" },
  { name: "bea", text: " is going to Netplay Night", time: "5h ago", action: "join" },
  { name: "paolo", text: " reached a 1,500 rating in Melee", time: "Yesterday", action: "gg" },
  { name: "rj", text: " joined Manila Tekken", time: "2 days ago" },
];

function Sessions({ sessions, initialSessionCount, gameArt, rsvps, openSession, selectSession, go }: Pick<SocialProps, "sessions" | "initialSessionCount" | "gameArt" | "rsvps" | "openSession" | "selectSession" | "go">) {
  const [expandGoing, setExpandGoing] = useState(false);
  const [expandPast, setExpandPast] = useState(false);
  const going = sessions.map((session, index) => ({ session, index })).filter(({ index }) => index === 1 || !!rsvps[index]);
  const hosting = sessions.map((session, index) => ({ session, index })).filter(({ index }) => index === 0 || index >= initialSessionCount);

  function openTool(index: number, tool: MobileSocialScreen) {
    selectSession(index);
    go(tool);
  }

  return <>
    <MainHeader title="Sessions" label="New session" action={() => go("New session")} />
    <div className="social-scan-banner">
      <StampPreview kind="scan" date="Today" />
      <span><strong>At an event?</strong><small>Scan the QR to collect your stamp</small></span>
      <Button primary onClick={() => openTool(0, "Scan stamp")}>Scan</Button>
    </div>
    <Heading>Hosting</Heading>
    {hosting.map(({ session, index }) => <section className="social-surface" key={index}>
      <button className="social-plain social-hosting-title" type="button" onClick={() => openSession(index)}>
        <strong>{session.name}</strong>{index === 0 && <span className="social-badge gold">Today</span>}
      </button>
      <small>{index === 0 ? "6:00 PM" : session.date} · {session.location ?? session.venue} · {session.count ?? 0}/{session.capacity}&nbsp;going</small>
      <div className="social-triple">
        <Button onClick={() => openTool(index, "Check-in")}>Check-in</Button><Button onClick={() => openTool(index, "Station board")}>Stations</Button><Button onClick={() => openTool(index, "Stamp QR")}>Stamp QR</Button>
      </div>
    </section>)}
    <Heading action={<SectionAction onClick={() => setExpandGoing(!expandGoing)}>{expandGoing ? "Show less" : "See all"}</SectionAction>}>Going</Heading>
    {(expandGoing ? going : going.slice(0, 1)).map(({ session, index }) => <button className="social-plain social-going-card" key={index} type="button" onClick={() => openSession(index)}>
      <Avatar placeholder="image" size={84} src={gameArt[session.game] === "melee.png" ? "/lobby/melee-hero.png" : gameArt[session.game] ? `/lobby/${gameArt[session.game]}` : undefined} />
      <span className="social-card-text">
        <span className="social-badge">{session.venue === "Online" ? "Online" : "In-person"}</span><strong>{session.name}</strong>
        <small>{socialIcon("calendar", 14)}{session.date}</small>
        <small>{socialIcon("pin", 14)}{session.host} · {session.location ?? session.venue}</small>
        <small>{socialIcon("friends", 14)}{session.count ?? 0}/{session.capacity}&nbsp;going{index === 1 ? " · you + 3" : ""}</small>
      </span>
    </button>)}
    <Heading action={<SectionAction onClick={() => setExpandPast(!expandPast)}>{expandPast ? "Show less" : "See all"}</SectionAction>}>Past</Heading>
    <div className="social-list">
      {[
        { title: "Friday Weekly #11", detail: "Oct 30 · placed 5th of 20 · stamp collected", index: 0 },
        { title: "Campus Clash", detail: "Oct 18 · placed 3rd of 32 · stamp collected", index: 3 },
        ...(expandPast ? [{ title: "Tekken Tuesdays", detail: "Oct 27 · stamp collected", index: 2 }] : []),
      ].map(({ title, detail, index }) => <button key={title} type="button" className="social-plain social-row" onClick={() => openSession(index)}>
        <span className="social-person-copy"><strong>{title}</strong><small>{detail}</small></span>{socialIcon("chevron", 18)}
      </button>)}
    </div>
  </>;
}

function CreateTeam({ social, go }: Pick<SocialProps, "social" | "go">) {
  const [draft, setDraft] = useState({ name: "", tag: "", game: "Valorant", logo: "" });
  const [members, setMembers] = useState<Member[]>([{ name: "shaun", role: "Controller", starter: true }]);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const starters = members.filter((member) => member.starter).length;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = draft.name.trim();
    const tag = draft.tag.trim().toUpperCase();
    if (!name || !/^[A-Z]{2,4}$/.test(tag)) return;
    if (social.teams.some((team) => team.game === draft.game && team.tag === tag)) {
      setError(`That tag is taken for ${gameLabel(draft.game)}.`);
      return;
    }
    social.addTeam({ ...draft, name, tag, roster: members });
    go("Team profile");
  }

  function loadLogo(file?: File) {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) return setError("Choose a PNG or JPG.");
    const reader = new FileReader();
    reader.onload = () => {
      const source = String(reader.result);
      const image = new Image();
      image.onload = () => {
        if (image.width < 256 || image.width !== image.height) return setError("Choose a square image at least 256 px wide.");
        setDraft((current) => ({ ...current, logo: source }));
        setError("");
      };
      image.onerror = () => setError("Could not read that image.");
      image.src = source;
    };
    reader.onerror = () => setError("Could not read that image.");
    reader.readAsDataURL(file);
  }

  return <form className="social-wizard" onSubmit={submit}>
    <label className="social-upload">
      <input type="file" className="visually-hidden" accept=".jpg,.jpeg,.png" onChange={(event) => loadLogo(event.target.files?.[0])} />
      <span className="social-upload-target"><Avatar placeholder="image" size={44} src={draft.logo || undefined} /></span>
      <span><strong>Team logo</strong><small>Square image, 256 px or larger</small></span>
    </label>
    <label className="social-field">Team name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required placeholder="Kanto Five" /></label>
    <div className="social-tag-game">
      <label className="social-field">Tag<input value={draft.tag} onChange={(event) => setDraft({ ...draft, tag: event.target.value.toUpperCase() })} pattern="[A-Z]{2,4}" minLength={2} maxLength={4} required placeholder="KNT" /></label>
      <label className="social-field">Game<select value={draft.game} onChange={(event) => setDraft({ ...draft, game: event.target.value })}>{teamGames.map((game) => <option key={game}>{game}</option>)}</select></label>
    </div>
    <Heading>Roster · {starters} of 5 starters</Heading>
    <div className="social-list">{members.map((member) => <PersonRow key={member.name} name={member.name === "shaun" ? "shaun (you)" : member.name} description={member.invited ? "Invited · waiting" : "Starter"} actions={<>{member.name === "shaun" && <span className="social-badge gold">Captain</span>}<select className="social-role" aria-label={`${member.name} role`} value={member.role} onChange={(event) => setMembers((current) => current.map((person) => person.name === member.name ? { ...person, role: event.target.value } : person))}>{roles.map((role) => <option key={role}>{role}</option>)}</select></>} />)}</div>
    <Heading action={<SectionAction onClick={() => setSearch(!search)}>Search</SectionAction>}>Invite friends</Heading>
    {search && <input aria-label="Find a friend to invite" placeholder="Find a friend" value={query} onChange={(event) => setQuery(event.target.value)} />}
    <div className="social-list">{["kai", "bea", "migs", "rj", "paolo"].map((name) => players.find((player) => player.name === name)!).filter((player) => !members.some((member) => member.name === player.name) && player.name.includes(query.toLowerCase())).map((player) => <PersonRow key={player.name} name={player.name} description={`${player.role} main · ${player.rank}`} actions={<Button onClick={() => setMembers([...members, { name: player.name, role: player.role, starter: starters < 5, invited: true }])}>Invite</Button>} />)}</div>
    {error && <p role="alert" className="social-error">{error}</p>}
    <BottomAction note="You can add the rest of the roster later"><button className="primary" disabled={!draft.name.trim() || !/^[A-Z]{2,4}$/.test(draft.tag)}>Create team</button></BottomAction>
  </form>;
}

function RegisterTeam({ social, go, sessions }: Pick<SocialProps, "social" | "go" | "sessions">) {
  const { team, registration } = social;
  const [chosen, setChosen] = useState(registration?.starters ?? team.roster.filter((member) => member.starter && !member.invited).map((member) => member.name));
  const match = sessions.find((item) => item.game === team.game);
  const status = (name: string) => registration?.confirmed.includes(name) || (!registration && team.id === "knt" && ["shaun", "kai", "bea"].includes(name));
  return <>
    <div className="social-surface social-register-summary">
      <strong>{match?.name ?? "Team session"}</strong> <span className="social-badge">{gameLabel(team.game)} 5v5</span>
      <small>{team.id === "knt" ? "Sat, Nov 14 · Online · ₱500 per team · 12/16 teams" : match ? `${match.date} · ${match.venue} · ${match.count ?? 0}/${match.capacity} teams` : "Awaiting schedule"}</small>
    </div>
    <label className="social-field">Team<select value={team.id} onChange={(event) => social.setTeamId(event.target.value)}>{social.teams.filter((item) => item.captain).map((item) => <option value={item.id} key={item.id}>{item.name} [{item.tag}]</option>)}</select></label>
    <Heading action={<small>{chosen.length} of 5</small>}>Pick 5 starters</Heading>
    <div className="social-list">{team.roster.map((member) => <label key={member.name} className={`social-register-player ${chosen.includes(member.name) ? "" : "unpicked"}`}>
      <input type="checkbox" checked={chosen.includes(member.name)} disabled={member.invited || registration?.sent} onChange={(event) => setChosen(event.target.checked ? [...chosen, member.name] : chosen.filter((name) => name !== member.name))} />
      <Avatar name={member.name} size={32} /><span className="social-person-copy"><strong>{member.name}{member.name === "shaun" && " (you)"}</strong><small>{member.role}{member.name === "shaun" ? " · Captain" : !member.starter ? " · Sub" : ""}</small></span>
      <small className={status(member.name) ? "gold-text" : ""}>{member.invited ? "Invited" : chosen.includes(member.name) ? status(member.name) ? "Confirmed" : "Waiting" : "Sub"}</small>
    </label>)}</div>
    <div className="social-info">{socialIcon("social-info", 18)}<p>Each starter gets a notification to confirm. {team.name} is registered once all five confirm.</p></div>
    <BottomAction note={`${registration?.confirmed.length ?? (team.id === "knt" ? 3 : 0)} of 5 have confirmed so far`}>
      {registration?.sent ? registration.confirmed.length === 5
        ? <Button primary onClick={() => go("My sessions")}>View sessions</Button>
        : <Button primary onClick={social.confirmStarters}>Simulate starter confirmations</Button>
        : <Button primary disabled={chosen.length !== 5 || !match} onClick={() => social.register(chosen)}>Send to starters</Button>}
    </BottomAction>
  </>;
}

function MatchRoom({ social, go }: Pick<SocialProps, "social" | "go">) {
  const [copied, setCopied] = useState(false);
  const { team, opponents, ready, veto, mapPool, seriesMaps, result } = social;
  const ourCount = team.id === "knt" ? (ready ? 5 : 4) : ready ? 5 : 0;
  const theirCount = team.id === "knt" ? 4 : 5;
  const rosterStatus = (tag: string, count: number, names: string[]) => <div className="social-ready-roster">
    <small>{tag}</small>{Array.from({ length: 5 }, (_, index) => <span key={index} className={index < count ? "social-ready-player" : "social-not-ready"}>{index < count && <Avatar name={names[index]} size={25} />}</span>)}
  </div>;

  return <>
    <div className="social-versus">
      <span><Avatar placeholder="image" size={40} src={team.logo} /><span><strong>{team.tag}</strong><small>{team.name}</small></span></span>
      <span className="social-versus-middle"><small>VS</small><span className="social-badge">BO3</span></span>
      <span><span><strong>{opponents.tag}</strong><small>{opponents.name}</small></span><Avatar size={40} placeholder="image" /></span>
    </div>
    <div className="social-surface">
      <Heading action={<strong className="gold-text">{ourCount + theirCount} / 10 ready</strong>}>Ready check</Heading>
      {rosterStatus(team.tag, ourCount, team.roster.filter(member => member.starter).map(member => member.name))}
      {rosterStatus(opponents.tag, theirCount, ["lance", "gab", "mae", "dom", "nico"])}
      <button className="social-section-action ready-action" type="button" onClick={social.toggleReady}>{ready ? "Unready" : "Ready up"}</button>
    </div>
    <Heading action={<strong className="gold-text">{veto.length === mapPool.length ? "Veto complete" : `${veto.length >= 4 ? opponents.tag : veto.length % 2 ? opponents.tag : team.tag} to ${veto.length < 2 ? "ban" : veto.length < 4 ? "pick" : "pick the decider"}`}</strong>}>Map veto</Heading>
    <div className="social-list">{mapPool.map((map) => {
      const choice = veto.find((item) => item.map === map);
      const teamTag = choice?.side === "them" ? opponents.tag : team.tag;
      const mapIndex = seriesMaps.indexOf(map);
      return <div className={`social-map-row ${choice && !choice.pick ? "banned" : ""}`} key={map}>
        <span className="social-map-thumb">{socialIcon("image", 22)}</span>
        <span className="social-person-copy"><strong>{map}</strong><small>{choice ? `${choice.pick ? "Picked" : "Banned"} by ${teamTag}` : veto.length >= 4 ? "Remaining · decider" : "Available"}</small></span>
        {choice ? <span className={`social-badge ${choice.pick ? "gold" : ""}`}>{choice.pick ? `Map ${mapIndex + 1}` : "Banned"}</span>
          : <button className="social-section-action map-action" type="button" onClick={() => social.vetoMap(map)}>{veto.length >= 4 ? "Map 3" : veto.length >= 2 ? "Pick" : "Ban"}</button>}
      </div>;
    })}</div>
    <div className="social-party-code">
      <span><small>Party code · host: shaun</small><strong>{ready ? `${team.tag}-7Q2X` : "Waiting"}</strong></span>
      <Button disabled={!ready} onClick={() => void navigator.clipboard.writeText(`${team.tag}-7Q2X`).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Copied" : "Copy"}</Button>
    </div>
    {result && <div className="social-info">{socialIcon("social-info", 18)}<p>Result {result.wins.join("–")} · {result.confirmed ? "Confirmed" : "Waiting for confirmation"}{result.mvp && ` · MVP ${result.mvp}`}</p></div>}
    <BottomAction>{result && !result.confirmed ? <Button primary onClick={social.confirmResult}>Confirm as opposing captain</Button>
      : <Button primary disabled={!ready || !!result || veto.length < 4} onClick={() => go("Report team result")}>Report result</Button>}</BottomAction>
  </>;
}

function TeamReport({ social, go }: Pick<SocialProps, "social" | "go">) {
  const { team, opponents, seriesMaps } = social;
  const [scores, setScores] = useState<string[][]>(team.id === "knt" ? [["13", "9"], ["11", "13"], ["13", "11"]] : [["", ""], ["", ""], ["", ""]]);
  const [mvp, setMvp] = useState("");
  const [error, setError] = useState("");
  const wins: [number, number] = [0, 0];
  const pointsToWin = gameLabel(team.game) === "MLBB" ? 1 : 13;

  function validScore(first: string, second: string) {
    if (first === "" || second === "") return false;
    const left = Number(first);
    const right = Number(second);
    const high = Math.max(left, right);
    const low = Math.min(left, right);
    return Number.isInteger(left) && Number.isInteger(right) && low >= 0 &&
      (pointsToWin === 1 ? high === 1 && low === 0 : high === 13 ? low <= 11 : high <= 99 && high > 13 && high - low >= 2 && low >= 12);
  }

  for (const [first, second] of scores) {
    if (wins.includes(mapsToWin) || !validScore(first, second)) break;
    wins[Number(first) > Number(second) ? 0 : 1] += 1;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let mapsPlayed = 0;
    const result: [number, number] = [0, 0];
    for (const [index, [first, second]] of scores.entries()) {
      if (result.includes(mapsToWin)) {
        if (first || second) setError(`${seriesMaps[index]} was not needed to decide the series. Clear both scores.`);
        if (first || second) return;
        break;
      }
      if (!validScore(first, second)) return setError(`Check the score for ${seriesMaps[index]}.`);
      result[Number(first) > Number(second) ? 0 : 1] += 1;
      mapsPlayed += 1;
    }
    if (mapsPlayed < mapsToWin || !result.includes(mapsToWin)) return setError("Enter enough map results to decide the series.");
    social.reportResult(result, mvp);
    go("Match room");
  }

  return <form className="social-wizard" onSubmit={submit}>
    <div className="social-section-heading"><small>Campus Clash · Quarterfinal</small><span className="social-badge">Best of 3</span></div>
    <div className="social-series">
      <span><Avatar placeholder="image" size={48} src={team.logo} /><strong>{team.tag}</strong></span>
      <strong>{wins[0]} <span>– {wins[1]}</span></strong>
      <span><Avatar placeholder="image" size={48} /><strong>{opponents.tag}</strong></span>
    </div>
    <Heading>Score per map</Heading>
    <div className="social-list">{seriesMaps.map((map, index) => <div className="social-map-row" key={map}>
      <span className="social-map-thumb">{socialIcon("image", 22)}</span>
      <span className="social-person-copy"><strong>{map}</strong><small>Map {index + 1}</small></span>
      <div className="social-score-fields">
        {[team.tag, opponents.tag].map((tag, side) => <input key={tag} type="number" min="0" max="99" inputMode="numeric" aria-label={`${map} ${tag} score`} value={scores[index][side]} onChange={(event) => {
          setError("");
          setScores((current) => current.map((score, row) => row === index ? score.map((value, column) => column === side ? event.target.value : value) : score));
        }} />)}
      </div>
      {validScore(...scores[index] as [string, string]) && <span className={`social-badge ${Number(scores[index][0]) > Number(scores[index][1]) ? "gold" : ""}`}>{Number(scores[index][0]) > Number(scores[index][1]) ? team.tag : opponents.tag}</span>}
    </div>)}</div>
    <label className="social-field">Series MVP (optional)<select value={mvp} onChange={(event) => setMvp(event.target.value)}><option value="">Select player</option>{team.roster.map(({ name }) => <option key={name}>{name}</option>)}</select></label>
    <div className="social-info">{socialIcon("social-info", 18)}<p>{opponents.tag}’s captain will be asked to confirm. If they disagree, the organizer decides.</p></div>
    {error && <p role="alert" className="social-error">{error}</p>}
    <BottomAction><button className="primary" disabled={!wins.includes(mapsToWin)}>{wins.includes(mapsToWin) ? `Submit ${wins.join("–")}` : "Submit result"}</button></BottomAction>
  </form>;
}

const profileStampTitles = ["Weekly #12", "Netplay Night", "Weekly #11", "Campus Clash"];
const initialListings = [{ id: "lg", game: "Valorant", name: "Lagoon Lions [LGN] need a Controller", note: "Gold–Plat · Fri & Sat nights", respond: "Apply" },
  { id: "bea", game: "Valorant", name: "bea is looking for a team", note: "Initiator · Plat 2 · weeknights", respond: "Invite" }];

export default function MobileSocialFrames({ screen, go, onBack, sessions, initialSessionCount, gameArt, rsvps, openSession, selectSession, social }: SocialProps) {
  const { player, team } = social;
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [allPlayers, setAllPlayers] = useState(false);
  const [sort, setSort] = useState(false);
  const [ggs, setGgs] = useState<string[]>([]);
  const [inviting, setInviting] = useState(false);
  const [managing, setManaging] = useState(false);
  const [stampDetail, setStampDetail] = useState("");
  const [lfgGame, setLfgGame] = useState("Valorant");
  const [posting, setPosting] = useState(false);
  const [listings, setListings] = useState(initialListings);
  const [responses, setResponses] = useState<string[]>([]);

  useEffect(() => { setNotice(""); setInviting(false); setManaging(false); setStampDetail(""); }, [screen]);

  function openProfile(name: string) {
    social.setPlayer(name);
    if (screen !== "Player profile") go("Player profile");
  }

  function share(details: string) {
    void navigator.clipboard.writeText(details).then(() => setNotice("Details copied."), () => setNotice("Could not copy details."));
  }

  if (!isMobileSocialScreen(screen)) return null;

  const detailTitle: Partial<Record<OwnScreen, string>> = { "Player profile": player, "Team profile": "Team", "Create team": "Create team", "Register team": "Register team", "Match room": "Match room", "Report team result": "Report result" };
  const isFriend = ["kai", "migs", "bea", "rj", "paolo", ...social.accepted].includes(player);
  const sortedFriends = [...new Set(["kai", "migs", "bea", "rj", "paolo", ...social.accepted])];
  if (sort) sortedFriends.sort((a, b) => a.localeCompare(b));

  let content: ReactNode;
  switch (screen) {
    case "My sessions":
      content = <Sessions {...{ sessions, initialSessionCount, gameArt, rsvps, openSession, selectSession, go }} />;
      break;
    case "Friends activity":
      content = <>
        <MainHeader title="Friends" label="Find players" action={() => go("Friends")} />
        <SharedTabs active={screen} go={go} />
        <button className="social-plain social-surface social-friends-going" type="button" onClick={() => openSession(0)}>
          <span className="social-cluster">{["kai", "migs", "bea", "rj"].map((name) => <Avatar name={name} key={name} size={24} />)}</span>
          <span className="social-person-copy"><strong>4 friends are going</strong><small>Friday Weekly #12 · tonight</small></span>{socialIcon("chevron", 18)}
        </button>
        <Heading>This week</Heading>
        <div className="social-list">{activities.map(({ name, text, time, action }) => <div className="social-person-row" key={name}>
          <Avatar name={name} size={40} /><span className="social-person-copy"><span><button className="social-plain social-inline-name" type="button" onClick={() => openProfile(name)}>{name}</button>{text}</span><small>{time}</small></span>
          {action === "stamp" && <button className="social-plain" type="button" onClick={() => openProfile(name)} aria-label="View kai’s stamps"><StampPreview kind="activity" date="Nov 6" /></button>}
          {action === "gg" && <Button disabled={ggs.includes(name)} onClick={() => setGgs([...ggs, name])}>{ggs.includes(name) ? "Sent" : "GG"}</Button>}
          {action === "join" && <Button onClick={() => openSession(1)}>Join</Button>}
        </div>)}</div>
      </>;
      break;
    case "Friends": {
      const normalized = query.trim().toLowerCase();
      const filtered = players.filter((item) => `${item.name} ${item.handle}`.toLowerCase().includes(normalized));
      content = <>
        <MainHeader title="Friends" label="Find players" action={() => document.getElementById("social-player-search")?.focus()} />
        <SharedTabs active={screen} go={go} />
        <label className="social-search">{socialIcon("search", 20)}<input id="social-player-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find players by name or in-game ID" aria-label="Find players by name or in-game ID" /></label>
        {normalized ? <><Heading>Players</Heading><div className="social-list">{filtered.map((item) => <button key={item.name} className="social-plain social-row" onClick={() => openProfile(item.name)} type="button"><Avatar name={item.name} size={40} /><span className="social-person-copy"><strong>{item.name}</strong><small>{item.handle}</small></span>{socialIcon("chevron", 18)}</button>)}</div>{!filtered.length && <p>No matching players.</p>}</> : <>
          <Heading>Requests · {social.requests.length}</Heading>
          <div className="social-list">{social.requests.map((name) => <PersonRow key={name} size={40} name={name} description={players.find((item) => item.name === name)?.note} actions={<div className="social-request-actions">
            <Button primary onClick={() => social.onRequest(name, true)}>Accept</Button>
            <button className="social-section-action" type="button" onClick={() => social.onRequest(name, false)}>Ignore</button>
          </div>} />)}</div>
          <Heading action={<SectionAction onClick={() => setAllPlayers(!allPlayers)}>{allPlayers ? "Show less" : "See all"}</SectionAction>}>Most played with</Heading>
          <PlayerStrip names={players.slice(0, allPlayers ? 7 : 5).map((item) => item.name)} profile={openProfile} />
          <Heading action={<SectionAction onClick={() => setSort(!sort)}>{sort ? "Sort by recent" : "Sort"}</SectionAction>}>Friends · {24 + social.accepted.length}</Heading>
          <div className="social-list">{sortedFriends.map((name) => <button key={name} className="social-plain social-row" type="button" onClick={() => openProfile(name)}>
            <Avatar name={name} size={40} /><span className="social-person-copy"><strong>{name}</strong><small>{name === "kai" && <span className="social-live-dot" />}{players.find((item) => item.name === name)?.note}</small></span>{socialIcon("chevron", 18)}
          </button>)}</div>
        </>}
      </>;
      break;
    }
    case "Player profile": {
      const person = players.find((item) => item.name === player);
      content = <>
        <div className="social-identity"><Avatar name={player} size={64} /><span><h2>{player}</h2><small>PUP Melee · Sta. Mesa · {player === "kai" ? 41 : 18} friends</small><small className="gold-text">{player === "kai" ? 5 : 3} mutual friends</small></span></div>
        <div className="social-double"><Button primary disabled={social.pending.includes(player)} onClick={() => {
          if (isFriend) setNotice(`You and ${player} are friends.`);
          else social.requestFriend(player);
        }}>{isFriend ? "Friends" : social.pending.includes(player) ? "Requested" : "Add friend"}</Button><Button onClick={() => setInviting(!inviting)}>Invite to session</Button></div>
        {inviting && <div className="social-surface">{sessions.slice(0, 3).map((session) => <Button key={session.name} onClick={() => { setNotice(`Invited ${player} to ${session.name}.`); setInviting(false); }}>{session.name}</Button>)}</div>}
        <div className="social-triple social-stats"><span><strong>{player === "kai" ? "1,604" : "1,512"}</strong><small>Melee · #1</small></span><span><strong>{player === "kai" ? 42 : person?.games ?? 0}</strong><small>Matches</small></span><span><strong>{player === "kai" ? 21 : 12}</strong><small>Stamps</small></span></div>
        {!!person?.games && <div className="social-head-to-head">
          <Heading action={<small>Melee</small>}>You vs {player}</Heading><div><Avatar name="shaun" size={40} /><strong>3</strong><span>–</span><strong>7</strong><Avatar name={player} size={40} /></div>
          <small>Last met at Friday Weekly #11 · you lost 1–2</small>
        </div>}
        <Heading action={<SectionAction onClick={() => setAllPlayers(!allPlayers)}>{allPlayers ? "Show less" : "See all"}</SectionAction>}>{player} plays most with</Heading>
        <PlayerStrip names={["migs", "shaun", "bea", "rj", "tonio", "kai", "paolo"].filter((name) => name !== player).slice(0, allPlayers ? 7 : 5)} profile={openProfile} versus />
        <Heading action={<SectionAction onClick={() => setStampDetail(stampDetail ? "" : `${player} collected ${profileStampTitles.join(", ")}.`)}>See all</SectionAction>}>Recent stamps</Heading>
        <div className="social-recent-stamps">{profileStampTitles.map((title, index) => <button className="social-plain" type="button" key={title} onClick={() => setStampDetail(title)}>
          <StampPreview kind="profile" title={title} date={["Nov 6, 2026", "Nov 1, 2026", "Oct 30, 2026", "Oct 18, 2026"][index]} />
        </button>)}</div>
        {stampDetail && <p role="status">{stampDetail}</p>}
      </>;
      break;
    }
    case "Teams":
      content = <>
        <MainHeader title="Friends" label="Create team" action={() => go("Create team")} />
        <SharedTabs active={screen} go={go} />
        <Heading>My teams</Heading>
        {social.teams.map((item) => <button className="social-plain social-team-card" type="button" key={item.id} onClick={() => { social.setTeamId(item.id); go("Team profile"); }}>
          <Avatar placeholder="image" size={48} src={item.logo} /><span className="social-person-copy"><span><strong>{item.name}</strong> <span className="social-badge">{item.tag}</span></span><small>{gameLabel(item.game)} · {item.captain ? "Captain" : "Player"} · {item.roster.length} players · {item.rating.toLocaleString("en")} rating</small></span>{socialIcon("chevron", 18)}
        </button>)}
        <Button onClick={() => go("Create team")}>Create a team</Button>
        <Heading action={<SectionAction onClick={() => setPosting(!posting)}>Post</SectionAction>}>Looking for group</Heading>
        <div className="filter-strip">{["Valorant", "MLBB", "LoL"].map((game) => <button type="button" key={game} aria-pressed={lfgGame === game} onClick={() => setLfgGame(game)}>{game}</button>)}</div>
        {posting && <form className="social-wizard" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setListings([...listings, { id: crypto.randomUUID(), game: lfgGame, name: String(data.get("listing")), note: String(data.get("schedule")), respond: "Apply" }]);
          setPosting(false);
        }}><label className="social-field">Listing<input required name="listing" /></label><label className="social-field">Schedule<input required name="schedule" /></label><button className="primary">Post listing</button></form>}
        {listings.filter((item) => item.game === lfgGame).map(({ id, name, note, respond }) => <div className="social-lfg-card" key={id}>
          <Avatar name={id} size={40} placeholder={id === "bea" ? "profile" : "image"} /><span className="social-person-copy"><strong>{name}</strong><small>{note}</small></span><Button onClick={() => setResponses([...responses, id])} disabled={responses.includes(id)}>{responses.includes(id) ? "Sent" : respond}</Button>
        </div>)}
      </>;
      break;
    case "Create team":
      content = <CreateTeam social={social} go={go} />;
      break;
    case "Team profile":
      content = <>
        <div className="social-identity"><Avatar placeholder="image" size={72} src={team.logo} /><span><h2>{team.name} <span className="social-badge">{team.tag}</span></h2><small>{gameLabel(team.game)} · PUP Esports Guild</small><small className="gold-text">Captain: {team.captain ? "shaun" : "bea"}</small></span></div>
        <div className="social-triple social-stats"><span><strong>{team.rating.toLocaleString("en")}</strong><small>Team rating</small></span><span><strong>{team.wins}–{team.losses}</strong><small>Record</small></span><span><strong>{team.events + Number(social.registration?.confirmed.length === 5)}</strong><small>Events</small></span></div>
        <Heading action={team.captain && <SectionAction onClick={() => setManaging(!managing)}>{managing ? "Done" : "Manage"}</SectionAction>}>Roster · {team.roster.length}</Heading>
        <div className="social-list">{team.roster.slice(0, managing ? undefined : 4).map((member) => <PersonRow key={member.name} name={member.name} description={member.role} actions={managing
          ? <div className="social-roster-actions"><select className="social-role" aria-label={`${member.name} role`} value={member.role} onChange={(event) => social.updateRoster(team.roster.map((item) => item.name === member.name ? { ...item, role: event.target.value } : item))}>{roles.map((role) => <option key={role}>{role}</option>)}</select>
            {member.invited ? <Button onClick={() => social.updateRoster(team.roster.map((item) => item.name === member.name ? { ...item, invited: false } : item))}>Simulate accept</Button>
              : <Button onClick={() => social.updateRoster(team.roster.map((item) => item.name === member.name ? { ...item, starter: !item.starter } : item))}>{member.starter ? "Starter" : "Sub"}</Button>}
          </div>
          : <span className={`social-badge ${member.name === "shaun" && team.captain ? "gold" : ""}`}>{member.name === "shaun" && team.captain ? "Captain" : member.invited ? "Invited" : member.starter ? "Starter" : "Sub"}</span>} />)}</div>
        {!managing && team.roster.length > 4 && <small>+ {team.roster.length - 4} more · {team.roster.slice(4).filter((person) => person.starter).length} starter, {team.roster.slice(4).filter((person) => !person.starter).length} sub</small>}
        {managing && <><Heading>Invite friends</Heading>{players.filter((person) => !team.roster.some((member) => member.name === person.name)).slice(0, 4).map((person) => <PersonRow key={person.name} name={person.name} description={person.role} actions={<Button onClick={() => social.updateRoster([...team.roster, { name: person.name, role: person.role, starter: false, invited: true }])}>Invite</Button>} />)}</>}
        {(team.id === "knt" || social.registration?.confirmed.length === 5) && <div className="social-next-match"><Heading action={<span className="social-badge">BO3</span>}>Next match · Quarterfinal</Heading><p><strong>{team.tag}</strong> vs <strong>{social.opponents.tag}</strong> · Campus Clash · Sat 7:00 PM</p><Button onClick={() => go("Match room")}>Open match room</Button></div>}
        {team.captain && <BottomAction><Button primary onClick={() => go("Register team")}>Register for a session</Button></BottomAction>}
      </>;
      break;
    case "Register team":
      content = <RegisterTeam key={team.id} {...{ social, go, sessions }} />;
      break;
    case "Match room":
      content = <MatchRoom key={team.id} social={social} go={go} />;
      break;
    case "Report team result":
      content = <TeamReport key={team.id} social={social} go={go} />;
      break;
  }

  return <section className="social-screen">
    {detailTitle[screen] && <DetailHeader title={detailTitle[screen]} back={onBack} share={screen === "Team profile" ? () => share(`${team.name} [${team.tag}]`) : screen === "Player profile" ? () => share(`${player} · Lobby`) : undefined} />}
    {content}
    {notice && <p role="status" className="social-notice">{notice}</p>}
  </section>;
}
