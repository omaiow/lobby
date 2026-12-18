"use client";

import { PlayerPhoto } from "./player-photo";
import { useState } from "react";
import { Stamp, stampHistory } from "./stamp";

type Action = () => void;
type StampDetails = React.ComponentProps<typeof Stamp>;
type Friend = [name: string, games: number];

const family: Friend[] = [["kai", 34], ["migs", 27], ["bea", 19], ["rj", 12], ["paolo", 9]];
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <img alt="" src={`/lobby/ui/${name}.svg`} width={size} height={size} />;
}

function Avatar({ name = "shaun", size = 32 }: { name?: string; size?: number }) {
  return <span className="web-avatar" style={{ width: size, height: size }}><PlayerPhoto name={name} /></span>;
}

function Button({ children, onClick, primary, disabled }: { children: React.ReactNode; onClick: Action; primary?: boolean; disabled?: boolean }) {
  return <button type="button" className={`${primary ? "primary" : "secondary"} web-button`} onClick={onClick} disabled={disabled}>{children}</button>;
}

function Heading({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return <div className="web-heading"><div><h1>{title}</h1><p>{text}</p></div>{children && <div className="web-heading-actions">{children}</div>}</div>;
}

function PanelTitle({ title, action, onAction }: { title: string; action?: string; onAction?: Action }) {
  return <div className="web-panel-title"><h2>{title}</h2>{action && onAction && <button className="web-text" type="button" onClick={onAction}>{action}</button>}</div>;
}

export function WebAccount({ onProfile }: { onProfile: Action }) {
  return <button type="button" className="web-account" onClick={onProfile}><Avatar /><span><strong>shaun</strong><small>Organizer · PUP Melee</small></span></button>;
}

export function WebDiscoverActions({ onProfile }: { onProfile: Action }) {
  return <div className="web-discover-actions"><Icon name="bell" size={24} /><button type="button" aria-label="Open profile" onClick={onProfile}><Avatar size={36} /></button></div>;
}

const posts = [
  ["kai collected the Weekly #12 stamp", "2h ago"],
  ["migs beat bea 2–1 in Winners R2", "3h ago · Friday Weekly #12"],
  ["bea is going to Netplay Night", "5h ago"],
  ["Kanto Five registered for Campus Clash", "6h ago · Valorant"],
  ["paolo reached a 1,500 rating in Melee", "Yesterday"],
  ["rj joined Manila Tekken", "2 days ago"],
] as const;

export function WebActivity({ compact = false, onOpen, onEvent, onTeam }: { compact?: boolean; onOpen: Action; onEvent?: Action; onTeam?: Action }) {
  const [cheered, setCheered] = useState<number[]>([]);
  const indexes = compact ? [0, 1, 2, 4] : [0, 1, 2, 3, 4, 5];
  return <section className={compact ? "web-card web-activity web-activity-compact" : "web-activity"}>
    <PanelTitle title={compact ? "Friends activity" : "Activity"} action={compact ? "See all" : undefined} onAction={onOpen} />
    {indexes.map((index) => <div className="web-activity-item" key={index}>
      <Avatar name={posts[index][0].split(" ")[0]} /><div><strong>{posts[index][0]}</strong>{!compact && <small>{posts[index][1]}</small>}</div>
      {compact ? <small>{["2h", "3h", "5h", "6h", "1d", "2d"][index]}</small> :
        index === 0 ? <div className="web-tiny-stamp" aria-hidden="true"><Icon name="trophy" size={18} /></div> :
        index === 2 && onEvent ? <Button onClick={onEvent}>Join</Button> :
        index === 3 && onTeam ? <Button onClick={onTeam}>View</Button> :
        index === 1 || index === 4 ? <Button onClick={() => setCheered((previous) => previous.includes(index) ? previous.filter((item) => item !== index) : [...previous, index])}>{cheered.includes(index) ? "GG sent" : "GG"}</Button> : null}
    </div>)}
  </section>;
}

const defaultStations = [
  ["kai vs. migs", "Winners R2 · 12 min · 1–0", "Stream"],
  ["bea vs. rj", "Winners R2 · 8 min · 0–0", "In use"],
  ["ally vs. tonio", "Losers R1 · 3 min · 1–1", "In use"],
  ["jun vs. paolo", "Called 1 min ago · waiting", "Called"],
  ["Casuals", "Open for friendlies", "Casuals"],
  ["Free", "GameCube + CRT", "Free"],
] as const;

const queue = [["Winners R2 · Match 8", "cris vs. nico"], ["Losers R1 · Match 3", "gab vs. lance"], ["Losers R1 · Match 4", "mae vs. dom"]] as const;

export function WebDashboard({ name, location, checkedIn, capacity, station, stationNumber, result, confirmed, stampCount, onCheckIn, onSetup, onStamp, onReport, onCall }: {
  name: string; location: string; checkedIn: boolean; capacity: number; station: string; stationNumber: number; result: string; confirmed: boolean; stampCount: number;
  onCheckIn: Action; onSetup: Action; onStamp: Action; onReport: Action; onCall: (number: number) => void;
}) {
  const [called, setCalled] = useState<string[]>([]);
  const occupied = station === "Called" && stationNumber === 6;
  const nextMatch = queue.find(([, name]) => !called.includes(name));
  function call(name = nextMatch?.[1]) {
    if (!name || occupied) return;
    setCalled((previous) => [...previous, name]);
    onCall(6);
  }
  return <div className="web-frame">
    <div className="web-heading"><div><h1>{name} <span className="web-badge web-live">Live</span></h1><p>Winners bracket · Round 2 · {location}</p></div>
      <div className="web-heading-actions"><Button onClick={onStamp}>Show stamp QR</Button><Button onClick={onCheckIn}>Check-in</Button><Button onClick={() => call()} disabled={!nextMatch || occupied} primary>Call next match</Button></div>
    </div>
    <div className="web-stats-grid">
      {[[`${Math.min(capacity, checkedIn ? 12 : 11)} / ${capacity}`, "Checked in"], [6, "Stations · 4 in use"], [confirmed ? "8 / 15" : "7 / 15", "Matches done"], [47 + stampCount, "Stamps collected"]].map(([value, caption]) => <div key={caption} className="web-card"><strong>{value}</strong><small>{caption}</small></div>)}
    </div>
    <div className="web-columns">
      <section>
        <PanelTitle title="Stations" action="Set up stations" onAction={onSetup} />
        <div className="web-station-grid">{defaultStations.map(([match, details, status], index) => {
          const changed = occupied && index + 1 === stationNumber;
          const free = !changed && status === "Free";
          return <article className="web-station" data-free={free} key={index}>
            <div><small>Station {index + 1}</small><span className={`web-badge${status === "Stream" ? " web-live" : ""}`}>{changed ? station : status}</span></div>
            <strong>{changed ? called.at(-1) ?? "Next match" : match}</strong><small>{changed ? "Called just now · waiting" : details}</small>
            {free ? <Button onClick={() => call()}>Call next match</Button> : status !== "Casuals" && <button className="web-text" type="button" onClick={onReport}>Report result</button>}
          </article>;
        })}</div>
      </section>
      <aside className="web-rail">
        <section className="web-card"><div className="web-panel-title"><h2>Up next</h2><small>Queue ({Math.max(0, 6 - called.length)})</small></div>
          {queue.filter(([, name]) => !called.includes(name)).map(([round, name]) => <div className="web-queue-row" key={name}><div><small>{round}</small><strong>{name}</strong></div><Button onClick={() => call(name)} disabled={occupied}>Call</Button></div>)}
          {!nextMatch && <p>No queued demo matches.</p>}
        </section>
        <section className="web-card"><PanelTitle title="Recent results" />
          {[[ "kai", "2–0", "jun"], ["bea", "2–1", "tonio"], ["migs", "2–0", "ally"]].map(([first, score, second], index) => <div className="web-results-row" key={first}><span>{first} <strong>{index === 0 && result ? result : score}</strong> {second}</span><small>{index === 0 && result && !confirmed ? "pending" : "confirmed"}</small></div>)}
        </section>
      </aside>
    </div>
  </div>;
}

const players = [
  ["kai", 42, 1604, "+18", "31–11", "74%", "Nov 6"],
  ["migs", 38, 1571, "+9", "26–12", "68%", "Nov 6"],
  ["bea", 35, 1540, "−6", "22–13", "63%", "Nov 6"],
  ["shaun (you)", 29, 1512, "+14", "17–12", "59%", "Nov 6"],
  ["rj", 24, 1488, "−11", "13–11", "54%", "Oct 30"],
  ["paolo", 18, 1455, "+22", "9–9", "50%", "Nov 6"],
  ["jun", 21, 1431, "−4", "10–11", "48%", "Oct 30"],
  ["ally", 15, 1402, "—", "6–9", "40%", "Oct 23"],
  ["tonio", 12, 1388, "−8", "5–7", "42%", "Nov 6"],
  ["cris", 9, 1350, "+5", "3–6", "33%", "Oct 16"],
] as const;

export function WebRankings({ community, game, confirmed, onCompare }: { community: string; game: string; confirmed: boolean; onCompare: Action }) {
  const [period, setPeriod] = useState("All time");
  const [opponent, setOpponent] = useState("kai");
  const rows = period === "All time" ? players : players.filter((row) => row[6] === "Nov 6");
  return <div className="web-frame">
    <Heading title="Rankings" text="Elo rating, updated after each confirmed result · ranked after 5 matches">
      <span className="web-select-label">{community}</span><span className="web-select-label">{game}</span>
      <select aria-label="Ranking period" value={period} onChange={(event) => setPeriod(event.target.value)}><option>All time</option><option>This week</option></select>
    </Heading>
    <div className="web-columns">
      <div className="web-table-wrap">
        <table className="web-ranking-table">
          <thead><tr>{["#", "Player", "Rating", "7 days", "W–L", "Win %", "Last played"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{rows.map(([name, matches, rating, change, record, wins, date]) => {
            const current = name === "shaun (you)";
            return <tr key={name} data-current={current}>
              <td>{players.findIndex((player) => player[0] === name) + 1}</td>
              <th scope="row"><Avatar name={String(name)} size={26} /><span>{name}<small>{matches + Number(current && confirmed)} matches</small></span></th>
              <td>{(rating + (current && confirmed ? 16 : 0)).toLocaleString("en-US")}</td>
              <td className={change.startsWith("+") ? "web-positive" : ""}>{change.startsWith("+") ? "↑ " : change.startsWith("−") ? "↓ " : ""}{change}</td>
              <td>{record}</td><td>{wins}</td><td>{date}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <aside className="web-rail">
        <section className="web-card web-standing"><small>Your standing</small><div><strong>#4</strong><span>{confirmed ? "1,528" : "1,512"} rating</span></div><strong className="web-positive">+14 this week</strong><progress value={70} max={100} aria-label="Progress to third place" /><p>{confirmed ? 12 : 28} points behind bea for #3</p></section>
        <section className="web-card"><div className="web-panel-title"><h2>Head-to-head</h2><select aria-label="Opponent" value={opponent} onChange={(event) => setOpponent(event.target.value)}><option>kai</option><option>migs</option><option>bea</option></select></div>
          <div className="web-h2h"><span><Avatar /> You</span><strong>{opponent === "kai" ? "3 – 7" : opponent === "migs" ? "5 – 4" : "4 – 4"}</strong><span><Avatar name={opponent} /> {opponent}</span></div><Button onClick={onCompare}>Compare head-to-head</Button>
        </section>
      </aside>
    </div>
  </div>;
}

function Favorites({ onPlayer, count = 5 }: { onPlayer: Action; count?: number }) {
  return <section className="web-card"><PanelTitle title="Most played with" action="See all" onAction={onPlayer} />
    {family.slice(0, count).map(([name, games]) => <button className="web-person-row" type="button" key={name} onClick={onPlayer}>
      <Avatar name={name} /><span><strong>{name}</strong><small>{games} games</small></span><Icon name="chevron" size={16} />
    </button>)}
  </section>;
}

function TeamList({ title, team, onTeam, onCreate, showCreate = true }: { title: string; team: string; onTeam: Action; onCreate: Action; showCreate?: boolean }) {
  const teams = [["Kanto Five", "KNT", "Valorant · Captain · 1,420"], ["Guild Gaming", "GLD", "MLBB · Player · 1,315"]];
  if (team && !teams.some(([name]) => name === team)) teams.push([team, "", "Captain"]);
  return <section className="web-card"><PanelTitle title={title} action={showCreate ? undefined : "Manage"} onAction={onTeam} />
    {teams.map(([name, code, description]) => <button className="web-person-row" type="button" key={name} onClick={onTeam}>
      <span className="web-avatar"><Icon name="image" size={18} /></span><span><strong>{name} <small className="web-team-code">{code}</small></strong><small>{description}</small></span><Icon name="chevron" size={16} />
    </button>)}
    {showCreate && <Button onClick={onCreate}>Create a team</Button>}
  </section>;
}

export function WebProfile({ loggedSessions, confirmed, claims, team, passport, onPassport, onScan, onTeams, onPlayer, onRankings, onExit }: {
  loggedSessions: number; confirmed: boolean; claims: StampDetails[]; team: string; passport: boolean;
  onPassport: Action; onScan: Action; onTeams: Action; onPlayer: Action; onRankings: Action; onExit: Action;
}) {
  const [view, setView] = useState<"Overview" | "Teams" | "Matches">("Overview");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("shaun");
  const profileTabs = ["Overview", "Passport", "Teams", "Matches"] as const;
  return <div className="web-frame">
    <div className="web-card web-profile-header">
      <Avatar size={96} /><div className="web-identity"><h1>{name}</h1><p>Sta. Mesa, Manila · 24 friends</p><span className="web-badge">Organizer · PUP Melee</span></div>
      <div className="web-profile-stats">{[[23 + loggedSessions, "Sessions"], [87 + Number(confirmed), "Matches"], [12 + claims.length, "Stamps"], [confirmed ? "1,528" : "1,512", "Melee rating"]].map(([value, label]) => <div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>
      <Button onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit profile"}</Button>
    </div>
    {editing && <div className="web-edit-profile"><label>Display name<input value={name} onChange={(event) => setName(event.target.value)} /></label><Button onClick={onExit}>Sign out</Button></div>}
    <nav className="web-profile-tabs" aria-label="Profile views">{profileTabs.map((tab) => <button type="button" key={tab} aria-current={(passport ? "Passport" : view) === tab ? "page" : undefined} onClick={() => {
      if (tab === "Passport") { if (!passport) onPassport(); }
      else { setView(tab); if (passport) onPassport(); }
    }}>{tab}</button>)}</nav>
    <div className="web-columns">
      <section>
        {!passport && view === "Teams" ? <TeamList title="Teams" team={team} onTeam={onTeams} onCreate={onTeams} /> :
          !passport && view === "Matches" ? <div className="web-card"><PanelTitle title="Matches" /><p>{confirmed ? "A newly confirmed result is ready to view." : "Recent matches from PUP Melee."}</p><Button onClick={onRankings}>View rankings</Button></div> :
          <><div className="web-passport-heading"><div><h2>Passport · {12 + claims.length} stamps</h2><p>from 4 communities · next badge at 25</p></div><progress value={12 + claims.length} max={25} aria-label="Passport badge progress" /></div>
            <div className="web-passport-grid"><button className="web-empty-stamp" type="button" onClick={onScan}><span>+</span><strong>Weekly #13</strong><small>Upcoming</small></button>
              {[...claims, ...stampHistory].map((stamp, index) => <Stamp key={`${stamp.title}-${index}`} {...stamp} />)}
            </div></>}
      </section>
      <aside className="web-rail"><Favorites onPlayer={onPlayer} count={4} /><TeamList title="Teams" team={team} onTeam={onTeams} onCreate={onTeams} showCreate={false} /></aside>
    </div>
  </div>;
}

export function WebFriends({ requests, accepted, team, onRequest, onPlayer, onTeam, onCreate, onEvent }: {
  requests: string[]; accepted: string[]; team: string; onRequest: (name: string, accept: boolean) => void; onPlayer: Action; onTeam: Action; onCreate: Action; onEvent: Action;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("Valorant");
  const [applied, setApplied] = useState(false);
  const [invited, setInvited] = useState(false);
  const matches = [...new Set([...family.map(([name]) => name), ...accepted, ...requests])].filter((name) => name.includes(query.trim().toLowerCase()));
  return <div className="web-frame">
    <Heading title="Friends" text={`${24 + accepted.length} friends · ${team && !["Kanto Five", "Guild Gaming"].includes(team) ? 3 : 2} teams · ${requests.length} requests`}>
      <label className="prototype-search"><span className="visually-hidden">Find players by name or in-game ID</span><input placeholder="Find players by name or in-game ID" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <Button onClick={onPlayer} primary>Add friend</Button>
    </Heading>
    {query.trim() && <div className="web-card web-search-results"><PanelTitle title="Players" />{matches.length ? matches.map((name) => <Button key={name} onClick={onPlayer}>{name}</Button>) : <p>No matching demo players.</p>}</div>}
    <div className="web-social-columns">
      <aside className="web-rail">
        <section className="web-card"><PanelTitle title={`Requests · ${requests.length}`} />
          {requests.map((name) => <div className="web-request" key={name}><Avatar name={name} /><div><strong>{name}</strong><small>{name === "tonio" ? "3 mutual friends" : "Played you twice"}</small>
            <div><Button onClick={() => onRequest(name, true)} primary>Accept</Button><Button onClick={() => onRequest(name, false)}>Ignore</Button></div></div></div>)}
          {requests.length === 0 && <p>No pending requests.</p>}
        </section>
        <Favorites onPlayer={onPlayer} />
      </aside>
      <WebActivity onOpen={onPlayer} onEvent={onEvent} onTeam={onTeam} />
      <aside className="web-rail"><TeamList title="My teams" team={team} onTeam={onTeam} onCreate={onCreate} />
        <section className="web-card"><PanelTitle title="Looking for group" action="Post" onAction={onCreate} />
          <div className="web-group-tags">{["Valorant", "MLBB", "LoL"].map((item) => <button key={item} type="button" aria-pressed={item === group} onClick={() => setGroup(item)}>{item}</button>)}</div>
          {group === "Valorant" ? <>
            <div className="web-queue-row"><div><strong>LGN need a Controller</strong><small>Gold–Plat · Fri &amp; Sat nights</small></div><Button onClick={() => setApplied(!applied)}>{applied ? "Applied" : "Apply"}</Button></div>
            <div className="web-queue-row"><div><strong>bea is looking for a team</strong><small>Initiator · Plat 2 · weeknights</small></div><Button onClick={() => setInvited(!invited)}>{invited ? "Invited" : "Invite"}</Button></div>
          </> : <p>No demo listings for {group}.</p>}
        </section>
      </aside>
    </div>
  </div>;
}

const homeRoster = [["shaun", "Controller · Captain"], ["kai", "Duelist"], ["bea", "Initiator"], ["migs", "Sentinel"], ["rj", "Duelist"]];
const awayRoster = [["lance", "Controller · Captain"], ["gab", "Duelist"], ["mae", "Initiator"], ["dom", "Sentinel"], ["nico", "Flex"]];
const maps = [["Ascent", "Banned by KNT", "Banned"], ["Bind", "Banned by LGN", "Banned"], ["Haven", "Picked by KNT", "Map 1"], ["Lotus", "Picked by LGN", "Map 2"], ["Split", "Remaining · decider", "Map 3"]];
const partyCode = "KNT-7Q2X";

export function WebMatchRoom({ team, ready, veto, onReady, onVeto, onReport }: { team: string; ready: boolean; veto: string; onReady: Action; onVeto: (map: string) => void; onReport: Action }) {
  const [copied, setCopied] = useState(false);
  const roster = (title: string, entries: string[][], home = false) => <section className="web-card web-roster"><PanelTitle title={title} />
    {entries.map(([name, role], index) => {
      const isReady = home ? index > 0 || ready : index < entries.length - 1;
      return <div className="web-roster-row" key={name} data-ready={isReady}><Avatar name={name} /><span><strong>{name}</strong><small>{role}</small></span>{home && index === 0 ? <button className="web-text" type="button" onClick={onReady}>{ready ? "Ready" : "Ready up"}</button> : <small>{isReady ? "Ready" : "Not ready"}</small>}</div>;
    })}</section>;
  return <div className="web-frame">
    <div className="web-heading"><div><h1>Campus Clash · Quarterfinal <span className="web-badge">BO3</span></h1><p>Valorant 5v5 · Online · Sat, Nov 14 · 7:00 PM</p></div>
      <div className="web-heading-actions"><div className="web-party"><span><small>Party code</small><strong>{partyCode}</strong></span><Button onClick={async () => {
        try { await navigator.clipboard.writeText(partyCode); setCopied(true); } catch { setCopied(false); }
      }}>{copied ? "Copied" : "Copy"}</Button></div><Button onClick={onReport} primary>Report result</Button></div>
    </div>
    <div className="web-card web-versus">
      <div><span className="web-team-avatar"><Icon name="image" size={24} /></span><span><strong>{team || "Kanto Five"}</strong><small>KNT · 1,420 team rating</small><small className="web-positive">{ready ? "5/5" : "4/5"} ready</small></span></div>
      <div><small>vs</small><strong className="web-positive">{veto ? `${veto} selected` : "LGN to pick the decider"}</strong></div>
      <div><span><strong>Lagoon Lions</strong><small>LGN · 1,388 team rating</small><small>4/5 ready</small></span><span className="web-team-avatar"><Icon name="image" size={24} /></span></div>
    </div>
    <div className="web-match-columns">
      {roster("KNT roster", homeRoster, true)}
      <section className="web-veto"><PanelTitle title="Map veto" />
        {maps.map(([name, details, status]) => <div className="web-map-row" data-banned={details.includes("Banned")} key={name}>
          <span className="web-map-art"><Icon name="image" size={24} /></span><div><strong>{name}</strong><small>{veto === name ? "Decider selected" : details}</small></div>
          {name === "Split" ? <Button onClick={() => onVeto(name)}>{veto === name ? "Selected" : "Map 3"}</Button> : <span className={`web-badge${status.startsWith("Map") ? " web-map-pick" : ""}`}>{status}</span>}
        </div>)}
      </section>
      {roster("LGN roster", awayRoster)}
    </div>
  </div>;
}
