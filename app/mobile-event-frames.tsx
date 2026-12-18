"use client";

import { PlayerPhoto } from "./player-photo";
import { useState, type FormEventHandler, type ReactNode } from "react";
import { Stamp, stampHistory } from "./stamp";
import "./mobile-event-frames.css";

type Destination = "Session details" | "Scan stamp" | "Passport" | "Rankings" | "Player profile" |
  "Station setup" | "Station board" | "Report score" | "Generate bracket" | "New session" | "Profile";

type SessionPreview = {
  name: string; date: string; venue: string; host: string; capacity: number; full: boolean;
  game: string; format: string; fee?: number;
};

type Props = {
  screen: string;
  session: SessionPreview;
  children: ReactNode;
  stampCount: number;
  going: number;
  checkedIn: boolean;
  paid: boolean;
  stationNumber: number;
  station: string;
  onNavigate: (screen: Destination) => void;
  wizard: {
    step: ReactNode;
    details: ReactNode;
    capacity: ReactNode;
    format: ReactNode;
    claims: ReactNode;
    submit: FormEventHandler<HTMLFormElement>;
    next: ReactNode;
    fixed: boolean;
    venue: ReactNode;
  };
  actions: {
    rsvpStatus?: string;
    pledged: boolean;
    saveRsvp: (bringSetup: boolean) => void;
    cancelRsvp: () => void;
    togglePaid: () => void;
    toggleCheckIn: () => void;
    report: FormEventHandler<HTMLFormElement>;
    result: string;
    confirmed: boolean;
    confirmScore: () => void;
    claimStamp: () => void;
    alreadyClaimed: boolean;
    stampArt: string;
    banner?: string;
    stamps: { game: string; title: string; date: string; art: string }[];
    signOut: () => void;
    assignStation: (number: number) => void;
    startBracket: (format: string) => void;
    bracket: string;
    setStation: (status: string) => void;
  };
};

const icon = (name: string, size = 20) => <img src={`/lobby/ui/${name}.svg`} width={size} height={size} alt="" />;
const avatar = (name: string, size = 40) => <span className="me-avatar" style={{ width: size, height: size }}><PlayerPhoto name={name} /></span>;

const initialAttendees = [
  { name: "kai", setup: "GameCube + CRT", paid: true, here: true },
  { name: "migs", setup: "GameCube + CRT", paid: true, here: true },
  { name: "jun", setup: "", paid: true, here: false },
  { name: "bea", setup: "", paid: false, here: false },
  { name: "paolo", setup: "GameCube + monitor", paid: false, here: false },
];

const seedRows = [
  { name: "kai", rating: "1,604", played: 42, record: "31–11" },
  { name: "migs", rating: "1,571", played: 38, record: "26–12" },
  { name: "bea", rating: "1,540", played: 35, record: "22–13" },
  { name: "shaun", rating: "1,512", played: 29, record: "17–12" },
  { name: "rj", rating: "1,488", played: 24, record: "13–11" },
  { name: "paolo", rating: "1,455", played: 18, record: "9–9" },
];

function button(label: string, onClick: () => void, primary = false) {
  return <button type="button" className={primary ? "primary" : "secondary"} onClick={onClick}>{label}</button>;
}

function chips(values: string[], current: string, choose: (value: string) => void, segmented = false) {
  return <div className={segmented ? "segmented" : "me-chips"}>{values.map((value) => (
    <button key={value} type="button" aria-pressed={current === value} onClick={() => choose(value)}>{value}</button>
  ))}</div>;
}

function stats(values: [number | string, string][]) {
  return <div className="me-stats">{values.map(([value, label]) => <div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>;
}

function Toggle({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: () => void }) {
  return <label className="me-toggle-label"><span>{label}{detail && <small>{detail}</small>}</span>
    <input type="checkbox" className="me-switch" checked={value} onChange={onChange} />
  </label>;
}

function Stepper({ label, value, onChange, min = 0, max, name }: {
  label: string; value: number; onChange: (value: number) => void; min?: number; max: number; name?: string;
}) {
  return <div className="me-stepper" role="group" aria-label={label}>
    <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
    <output>{value}</output>
    <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    {name && <input type="hidden" name={name} value={value} />}
  </div>;
}

export function MobileEventFrame(props: Props) {
  const { screen, session, children, stampCount, going, checkedIn, paid, stationNumber, station, onNavigate, actions } = props;
  const [setup, setSetup] = useState<boolean | null>(null);
  const bringSetup = setup ?? (actions.rsvpStatus ? actions.pledged : true);
  const [controllers, setControllers] = useState(2);
  const [attendees, setAttendees] = useState(initialAttendees);
  const [attendeeFilter, setAttendeeFilter] = useState("All");
  const [attendeeSearch, setAttendeeSearch] = useState("");
  const [match, setMatch] = useState("");
  const [scores, setScores] = useState([2, 1]);
  const [rankMode, setRankMode] = useState("Rating");
  const [rankClub, setRankClub] = useState(session.host);
  const [rankGame, setRankGame] = useState("Melee");
  const [editingIds, setEditingIds] = useState(false);
  const [profileIds, setProfileIds] = useState(["SHAU#123", "shaun_tk", "123456789 (1234)"]);
  const [stampFilter, setStampFilter] = useState("All");
  const { wizard } = props;
  const [date, setDate] = useState("");
  const [starts, setStarts] = useState("18:00");
  const [players, setPlayers] = useState(4);
  const [setups, setSetups] = useState(2);
  const [rules, setRules] = useState([true, true, false]);
  const [stampEnabled, setStampEnabled] = useState(true);
  const [autoStamp, setAutoStamp] = useState(true);
  const [venueSetups, setVenueSetups] = useState(2);
  const [arrived, setArrived] = useState(false);
  const [bracketFormat, setBracketFormat] = useState("");
  const [seeding, setSeeding] = useState("By rating");
  const [seedOrder, setSeedOrder] = useState(seedRows);
  const [expandSeeds, setExpandSeeds] = useState(false);

  const stampTotal = 12 + stampCount;
  const primary = (label: string, next: Destination) => button(label, () => onNavigate(next), true);
  const actionBar = (content: ReactNode, note?: string) => <div className="me-action">{content}{note && <small>{note}</small>}</div>;
  const message = (copy: string) => <div className="me-note">{icon("info", 18)}<small>{copy}</small></div>;
  const currentStamp = { title: session.name.replace(/^Friday /, ""), date: session.date.split(" · ")[0].replace(/^[A-Za-z]{3}, /, ""), art: actions.stampArt };

  let content: ReactNode;
  switch (screen) {
    case "RSVP":
      content = <>
        <div className="me-rsvp-context"><div className="wireframe-image">{actions.banner ? <img className="rsvp-cover" src={`/lobby/${actions.banner}`} alt="" /> : icon("image", 24)}</div><h2>{session.name}</h2><p>Hosted by {session.host}</p></div>
        <section className="me-sheet" aria-label="RSVP details">
          <span className="me-handle" aria-hidden="true" /><h2>RSVP to {session.name}</h2>
          <p>{session.date}{session.fee ? ` · ₱${session.fee} entry` : ""}</p>
          <strong>Are you bringing a setup?</strong>
          {chips(["Yes, I'll bring one", "No setup"], bringSetup ? "Yes, I'll bring one" : "No setup", (choice) => setSetup(choice !== "No setup"), true)}
          {bringSetup && <div className="prototype-form">
            <label>Platform<select defaultValue="GameCube"><option>GameCube</option><option>PC</option><option>PlayStation 5</option></select></label>
            <label>Display<select defaultValue="CRT TV"><option>CRT TV</option><option>Monitor</option></select></label>
            <div className="me-row"><span>Controllers you'll bring</span><Stepper label="controllers" value={controllers} max={4} onChange={setControllers} /></div>
            {message("Your setup adds 4 spots. Bring it by 5:45 PM so the organizer can assign it a station.")}
          </div>}
          {actionBar(<>
            {button(session.full ? "Join waitlist" : "Confirm RSVP", () => { actions.saveRsvp(bringSetup); setSetup(null); }, true)}
            {actions.rsvpStatus && button("Cancel RSVP", () => { actions.cancelRsvp(); setSetup(null); })}
          </>)}
        </section>
      </>;
      break;
    case "Check-in": {
      const visibleAttendees = attendees.filter((person) =>
        person.name.includes(attendeeSearch.trim().toLowerCase()) &&
        (attendeeFilter === "All" || attendeeFilter === "Not here" && !person.here ||
          attendeeFilter === "Unpaid" && !person.paid || attendeeFilter === "Bringing setup" && person.setup),
      );
      const hereCount = 9 + attendees.filter(({ here }) => here).length + Number(checkedIn);
      content = <>
        <p>{session.name} · Organizer view</p>
        {stats([[going, "RSVP’d"], [hereCount, "Checked in"], ["5/6", "Setups here"]])}
        <label className="me-search">{icon("search", 18)}<input type="search" aria-label="Search attendees" placeholder="Search attendees" value={attendeeSearch} onChange={(event) => setAttendeeSearch(event.target.value)} /></label>
        {chips(["All", "Not here", "Unpaid", "Bringing setup"], attendeeFilter, setAttendeeFilter)}
        <div>{visibleAttendees.map((person) => <div className="me-list-row" key={person.name}>
          {avatar(person.name)}<span><strong>{person.name}</strong><small>{person.setup ? `Setup: ${person.setup}` : "No setup"}</small></span>
          {(["paid", "here"] as const).map((field) => <Toggle key={field} label={field === "paid" ? "Paid" : "Here"} value={person[field]} onChange={() => {
            setAttendees(attendees.map((entry) => entry.name === person.name ? { ...entry, [field]: !entry[field] } : entry));
          }} />)}
        </div>)}</div>
        <details className="me-demo-tools"><summary>My check-in</summary>
          {button(checkedIn ? "Undo check-in" : "Check in player", actions.toggleCheckIn)}
          {button(paid ? "Mark as unpaid" : "Mark as paid", actions.togglePaid)}
        </details>
        {actionBar(primary(`Generate bracket (${hereCount} players)`, "Generate bracket"))}
      </>;
      break;
    }
    case "Station board": {
      const queue = [["Winners R2 · Match 7", "jun vs. paolo"], ["Winners R2 · Match 8", "cris vs. nico"], ["Losers R1 · Match 3", "gab vs. lance"]];
      content = <><p>{session.name} · Winners bracket</p>
        <div className="me-chips"><span>4 stations</span><span>{match ? 4 : 3} in use</span><span>{match ? 0 : 1} free</span></div>
        <div className="me-station-grid">
          {[["kai vs. migs", "Winners R2 · 12 min"], ["bea vs. rj", "Winners R2 · 8 min"], ["ally vs. tonio", "Losers R1 · 3 min"]].map(([names, round], index) => (
            <button type="button" className="me-station" key={names} onClick={() => onNavigate("Report score")}>
              <span>Station {index + 1}<b className={index === 0 ? "me-stream" : ""}>{index === 0 ? "STREAM" : "IN USE"}</b></span><strong>{names}</strong><small>{round}</small>
            </button>
          ))}
          <div className="me-station me-free"><span>Station 4<b>{match ? "CALLED" : "FREE"}</b></span><strong>{match || "Free"}</strong><small>GameCube + CRT</small>{button(match ? "Report result" : "Call next match", () => {
            if (match) onNavigate("Report score");
            else { setMatch(queue[0][1]); actions.setStation("Called"); }
          })}</div>
        </div>
        <div className="me-heading"><h2>Up next</h2><small>Queue ({match ? 5 : 6})</small></div>
        <div>{queue.filter(([, names]) => names !== match).map(([round, names]) => <div key={names} className="me-list-row me-queue">
          <span><small>{round}</small><strong>{names}</strong></span>{button("Call", () => { setMatch(names); actions.setStation("Called"); })}
        </div>)}</div>
        <details className="me-demo-tools"><summary>Station controls</summary>
          {chips(["Free", "Called", "In use", "Casuals"], station, actions.setStation)}
        </details>
      </>;
      break;
    }
    case "Report score": {
      content = <><div className="me-heading"><p>Winners R2 · Station {stationNumber}</p><b className="me-tag">BEST OF 3</b></div>
        <form className="me-flow" onSubmit={actions.report}>
          <div className="me-score-card">
            {["kai", "migs"].map((name, index) => <div className="me-score-player" key={name}>
              {avatar(name, 64)}<strong>{name}</strong><small>{index ? "1,488" : "1,512"} rating</small>
              <Stepper label={name + " score"} value={scores[index]} max={9} onChange={(score) => setScores(scores.map((value, position) => index === position ? score : value))} name={index ? "second" : "first"} />
            </div>)}
            <span>vs</span>
          </div>
          {message("migs will be asked to confirm this score. If you disagree, the organizer decides.")}
          <small className="me-label">AFTER SUBMITTING</small>
          <div className="me-pending">{icon("clock", 24)}<div><strong>{actions.confirmed ? "Score confirmed" : actions.result ? "Waiting for migs to confirm" : "migs will confirm your score"}</strong><small>{actions.result ? "You reported " + actions.result : "Preview: " + scores.join("–")} for kai</small></div></div>
          {actions.result && !actions.confirmed && button("Confirm as opponent", actions.confirmScore)}
          {actionBar(<button className="primary">Submit {scores.join("–")}</button>)}
        </form>
      </>;
      break;
    }
    case "Rankings":
      content = <>
        <div className="me-select-pills">
          <select aria-label="Community" value={rankClub} onChange={(event) => setRankClub(event.target.value)}>{Array.from(new Set([session.host, "PUP Melee", "Manila Melee", "Manila Tekken"])).map((name) => <option key={name}>{name}</option>)}</select>
          <select aria-label="Game" value={rankGame} onChange={(event) => setRankGame(event.target.value)}>{Array.from(new Set(stampHistory.map(stamp => stamp.game))).map((game) => <option key={game}>{game}</option>)}</select>
        </div>
        {chips(["Rating", "Most active"], rankMode, setRankMode, true)}
        <table className="me-ranks"><thead><tr><th>#</th><th>PLAYER</th><th>{rankMode === "Rating" ? "RATING" : "MATCHES"}</th><th>W–L</th></tr></thead>
          <tbody>{seedRows.map((person, index) => <tr key={person.name} className={person.name === "shaun" ? "me-self" : undefined}><td>{index + 1}</td>
            <td><span>{avatar(person.name, 32)}<span><strong>{person.name}{person.name === "shaun" ? " (you)" : ""}</strong><small>{person.played} matches</small></span></span></td>
            <td><strong>{rankMode === "Rating" ? person.rating + (index === 0 || index === 3 ? " ↑" : index === 1 ? " ↓" : "") : person.played}</strong></td><td>{person.record}</td></tr>)}</tbody>
        </table>
        <small>Ranked after 5 matches · Elo rating, updated after each confirmed result</small>
        {button("Compare head-to-head", () => onNavigate("Player profile"))}
      </>;
      break;
    case "Profile":
      content = <>
        <div className="me-identity">{avatar("shaun", 72)}<span><h2>shaun</h2><p>Sta. Mesa, Manila · 24 friends</p><b className="me-tag">ORGANIZER · PUP MELEE</b></span></div>
        {stats([[23, "Sessions"], [87, "Matches"], [stampTotal, "Stamps"]])}
        <div className="me-heading"><h2>In-game IDs</h2><button type="button" className="text-button" onClick={() => setEditingIds(!editingIds)}>{editingIds ? "Done" : "Edit"}</button></div>
        <div>{["Slippi (Melee)", "Tekken 8", "MLBB"].map((game, index) => <div className="me-list-row me-profile-row" key={game}>
          {icon("game-id", 18)}<p>{game}</p>{editingIds
            ? <input value={profileIds[index]} aria-label={game + " ID"} onChange={(event) => setProfileIds(profileIds.map((id, i) => index === i ? event.target.value : id))} />
            : <strong>{profileIds[index]}</strong>}
        </div>)}</div>
        <div className="me-heading"><h2>Ratings</h2><button type="button" className="text-button" onClick={() => onNavigate("Rankings")}>See all</button></div>
        <div>{["PUP Melee", "Manila Melee"].map((community, index) => <div className="me-list-row me-profile-row" key={community}>{icon("rating", 18)}<p>Melee · {community}</p><strong>{index ? "1,430 · #18" : "1,512 · #4"}</strong></div>)}</div>
        <div className="me-heading"><h2>Most played with</h2><button type="button" className="text-button" onClick={() => onNavigate("Player profile")}>See all</button></div>
        <div className="me-people">{["kai", "migs", "bea", "rj", "paolo"].map((name, index) => <button type="button" key={name} onClick={() => onNavigate("Player profile")}>{avatar(name, 48)}<strong>{name}</strong><small>{[34, 27, 19, 12, 9][index]} games</small></button>)}</div>
        {button("Passport", () => onNavigate("Passport"))}{button("Sign out", actions.signOut)}
      </>;
      break;
    case "Stamp QR":
      content = <><p>{session.name} · Organizer view</p>
        <section className="me-qr"><h2>Scan to collect your stamp</h2><p>Open Lobby → Scan stamp</p>
          <button type="button" aria-label="Preview stamp scan" onClick={() => onNavigate("Scan stamp")}>{icon("event-qr-preview", 220)}</button>
          <p>{icon("clock", 16)} New code in 0:24</p><progress max={30} value={24} aria-label="Demo QR refresh preview" />
        </section>
        {stats([[46 + stampCount, "Stamps collected"], ["11:59 PM", "Claims close"]])}
        {message("Tip: put this on the stream monitor so the whole venue can scan. Checked-in players who miss it get the stamp automatically.")}
        {actionBar(button("Close stamp claims", () => onNavigate("Session details")))}
      </>;
      break;
    case "Scan stamp":
      content = <div className="me-scanner">
        <small className="me-label">CAMERA VIEW</small>
        <button type="button" className="me-viewfinder" aria-label={actions.alreadyClaimed ? "Open Passport" : "Simulate scan"} onClick={actions.claimStamp}>{icon("viewfinder", 240)}</button>
        <h2>Point your camera at the organizer's QR code</h2><p>The code refreshes every 30 seconds, so scan it live at the venue.</p>
        <div className="me-scanner-help"><strong>Checked in but can't scan?</strong><p>You'll get the stamp automatically when the event ends.</p></div>
      </div>;
      break;
    case "Stamp collected":
      content = <div className="me-collected">
        <div className="me-celebration"><div className="passport-stamps"><Stamp {...currentStamp} /></div></div>
        <b className="me-label">STAMP COLLECTED</b><h2>{session.name}</h2><p>{session.host} · {currentStamp.date}</p>
        <div className="me-milestone"><div className="me-heading"><strong>You now have {stampTotal} stamps</strong><small>Next badge at 25</small></div><progress value={stampTotal} max={25} aria-label="Next badge progress" /></div>
        {actionBar(<>{primary("View Passport", "Passport")}{button("Share to story", () => {
          if (navigator.share) void navigator.share({ title: session.name, text: `I collected a Lobby stamp from ${session.host}.` }).catch(() => {});
          else void navigator.clipboard?.writeText(`${session.name} · ${session.host}`).catch(() => {});
        })}</>)}
      </div>;
      break;
    case "Passport":
      content = <>
        <div className="me-milestone"><div className="me-heading"><span><h2>{stampTotal} stamps</h2><small>from 4 communities</small></span><small>Next badge at 25</small></div><progress value={stampTotal} max={25} aria-label="Next badge progress" /></div>
        {chips(["All", ...new Set([...stampHistory, ...actions.stamps].map(stamp => stamp.game))], stampFilter, setStampFilter)}
        <div className="passport-stamps me-passport">
          {(stampFilter === "All" || stampFilter === "Melee") && <button type="button" className="me-upcoming" onClick={() => onNavigate("Scan stamp")}><strong>＋</strong><span>Weekly #13<small>Upcoming</small></span></button>}
          {actions.stamps.filter(({ game }) => stampFilter === "All" || game === stampFilter).map((stamp, index) => <Stamp key={`claimed-${index}`} {...stamp} />)}
          {stampHistory.filter(({ game }) => stampFilter === "All" || game === stampFilter).map((stamp) => <Stamp key={stamp.title} {...stamp} />)}
        </div>
        {button("Scan stamp", () => onNavigate("Scan stamp"))}
      </>;
      break;
    case "New session":
      content = <form className="prototype-form me-flow" onSubmit={wizard.submit}>
        {wizard.step}{wizard.details}
        <label>Date<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <div className="prototype-row"><label>Starts<input type="time" value={starts} required onChange={(event) => setStarts(event.target.value)} /></label><label>Ends<input name="ends" type="time" defaultValue="22:00" required /></label></div>
        <input type="hidden" name="date" value={`${date}T${starts}`} />
        {wizard.venue}<label>Entry fee<input name="fee" type="number" min="0" placeholder="₱100 · paid at the door" /></label>
        {actionBar(wizard.next)}
      </form>;
      break;
    case "Capacity": {
      content = <form className="prototype-form me-flow" onSubmit={wizard.submit}>
        {wizard.step}<small>Set capacity by</small>{wizard.capacity}
        {wizard.fixed ? <label>Capacity<input type="number" name="capacity" min="2" defaultValue="16" required /></label> : <>
          {[["Players per setup", "How many players share one station", players, setPlayers, 1, 8, "players"], ["Setups the venue provides", "Counted before any player pledges", setups, setSetups, 0, 64, "setups"]].map(([label, description, count, setter, min, max, name]) => <div className="me-list-row me-step-row" key={String(name)}>
            <span>{String(label)}<small>{String(description)}</small></span><Stepper label={String(label)} value={Number(count)} min={Number(min)} max={Number(max)} onChange={setter as (value: number) => void} name={String(name)} />
          </div>)}
          <div className="me-milestone"><strong>{icon("capacity-users", 18)} Starts at {players * setups} spots</strong><small>Each setup a player pledges adds {players} spots. With 6 setups the session holds {6 * players} players.</small></div>
        </>}
        <small className="me-label">RSVP RULES</small>
        <div>{[["Waitlist when full", "Promote the next player when someone cancels"], ["Ask players to bring setups", "Show the setup question when RSVPing"], ["Approve RSVPs", "Members-only or invite-only events"]].map(([label, detail], index) =>
          <div className="me-list-row me-rule" key={label}><Toggle label={label} detail={detail} value={rules[index]} onChange={() => setRules(rules.map((rule, i) => index === i ? !rule : rule))} /></div>,
        )}</div>
        {actionBar(wizard.next)}
      </form>;
      break;
    }
    case "Format & stamp":
      content = <form className="prototype-form me-flow" onSubmit={wizard.submit}>
        {wizard.step}{wizard.format}<small className="me-label">EVENT STAMP</small>
        <div className="me-list-row me-rule"><Toggle label="Give attendees a stamp" detail="Players and spectators collect it by scanning your QR code" value={stampEnabled} onChange={() => setStampEnabled(!stampEnabled)} /></div>
        {stampEnabled && <>
          <div className="me-stamp-upload"><div className="passport-stamps"><Stamp title="Weekly #13" date="Nov 13, 2026" art="melee.png" /></div>
            <label>{icon("upload-image", 24)}<strong>Upload stamp art</strong><small>Square PNG or JPG, 512 px or larger</small><input type="file" accept="image/png,image/jpeg" /></label>
          </div>
          {wizard.claims}<div className="me-list-row me-rule"><Toggle label="Auto-stamp checked-in players" detail="For anyone who checked in but didn't scan" value={autoStamp} onChange={() => setAutoStamp(!autoStamp)} /></div>
        </>}
        {actionBar(wizard.next, "You can edit details until the session starts")}
      </form>;
      break;
    case "Station setup": {
      const setupList = ["kai's setup", "migs's setup", ...Array.from({ length: venueSetups }, (_, index) => `Venue setup ${index + 1}`), "paolo's setup", ...(arrived ? ["bea's setup"] : [])];
      const submit: FormEventHandler<HTMLFormElement> = event => {
        event.preventDefault();
        actions.assignStation(Number(new FormData(event.currentTarget).get("number")));
      };
      content = <form className="me-flow" onSubmit={submit}><p>{session.name} · {setupList.length} of {setupList.length + Number(!arrived)} pledged setups here</p>
        <small className="me-label">HERE · {setupList.length}</small>
        <div>{setupList.map((name, index) => <div className="me-list-row me-setup-row" key={name}>{icon("setup-monitor")}<span><strong>{name} {index === 0 && <b className="me-tag me-stream">STREAM</b>}</strong><small>{name.startsWith("Venue") ? "Venue · " : ""}GameCube + {index === 3 || name.startsWith("paolo") ? "monitor" : "CRT"}</small></span>
          <select aria-label={`Station for ${name}`} name={index === 0 ? "number" : undefined} defaultValue={index + 1}>{Array.from({ length: 12 }, (_, number) => <option value={number + 1} key={number}>Station {number + 1}</option>)}</select>
        </div>)}</div>
        {!arrived && <><small className="me-label">NOT HERE YET · 1</small><div className="me-list-row me-setup-row me-absent">{icon("setup-monitor")}<span><strong>bea's setup</strong><small>GameCube + CRT · pledged</small></span>{button("Mark here", () => setArrived(true))}</div></>}
        {button("Add a venue setup", () => setVenueSetups(Math.min(9, venueSetups + 1)))}
        <small>Set one station as the stream station from its picker. It’s skipped when matches are auto-assigned.</small>
        {actionBar(<button className="primary">Open station board ({setupList.length} stations)</button>)}
      </form>;
      break;
    }
    case "Generate bracket": {
      content = <><p>{session.name} · {11 + Number(checkedIn)} checked-in players</p>
        <label className="me-field">Format<select onChange={event => setBracketFormat(event.target.value)} defaultValue={session.format.includes("Round robin") ? "Round robin pools → Top 8 bracket" : "Single elimination"}><option>Round robin pools → Top 8 bracket</option><option>Single elimination</option></select></label>
        <small>Seeding</small>{chips(["By rating", "Random", "Manual"], seeding, (value) => {
          setSeeding(value);
          if (value === "By rating") setSeedOrder(seedRows);
          if (value === "Random") setSeedOrder(seedRows.map((person) => ({ person, order: Math.random() })).sort((a, b) => a.order - b.order).map(({ person }) => person));
        }, true)}
        <label className="me-field">Pools<select><option>2 pools · 6 and 5 players</option><option>1 pool · 11 players</option><option>3 pools · 4, 4, and 3 players</option></select></label>
        <div className="me-heading"><h2>Seeds</h2><button className="text-button" type="button" onClick={() => { setSeeding("Manual"); setSeedOrder([...seedOrder.slice(1), seedOrder[0]]); }}>Reorder</button></div>
        <div>{seedOrder.slice(0, expandSeeds ? 6 : 5).map((person, index) => (
          <div className="me-list-row me-seed" key={person.name}><small>{index + 1}</small>{avatar(person.name, 32)}<span><strong>{person.name}</strong><small>Pool {index % 2 ? "B" : "A"}</small></span><strong>{person.rating}</strong></div>
        ))}</div>
        {!expandSeeds && <button className="text-button" type="button" onClick={() => setExpandSeeds(true)}>Show more players</button>}
        {actions.bracket && button("Call match to station", () => {
          actions.setStation("Called");
          onNavigate("Station board");
        })}
        {actionBar(button("Start bracket", () => {
          const format = bracketFormat || session.format;
          actions.startBracket(format.startsWith("Round robin") ? "Round robin" : "Single elimination");
        }, true), "Players are notified when their first match is called")}
      </>;
      break;
    }
    default:
      return children;
  }

  return <div className="mobile-event-frame" data-event-frame={screen}>{content}</div>;
}
