"use client";

import { useState, type FormEvent } from "react";
import { games, gameArt, gameLabel } from "./catalog";
import "./live-profile.css";
import { Stamp } from "./stamp";
import { CropInput } from "./crop-input";
import { useContext } from "react";
import { ImageUploader } from "./auth-upload";
import type { LiveProps, LiveState, Profile } from "./live-types";

type Props = LiveProps & {
  userId?: string;
  openSession: (id: string) => void;
  openPlayer: (id: string) => void;
  onExit: () => void;
};
const day = 86400000;
const date = (at: number) =>
  new Date(at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });

function matches(state: LiveState, id: string) {
  return state.sessions
    .flatMap((session) =>
      (state.competition?.events[session.id]?.matches ?? []).flatMap((m) => {
        if (!m.confirmedAt || !m.result || !m.a || !m.b || (m.a !== id && m.b !== id)) return [];
        const side = m.a === id ? 0 : 1;
        const score = m.result[side],
          other = m.result[1 - side];
        return [
          {
            session,
            id: m.id,
            at: m.confirmedAt,
            opponent: side ? m.a : m.b,
            score,
            other,
            win: score > other,
          },
        ];
      }),
    )
    .sort((a, b) => b.at - a.at);
}

function Portrait({ player }: { player: Profile }) {
  return (
    <img
      src={player.photo || "/lobby/ui/profile.svg"}
      width={64}
      height={64}
      alt=""
      style={{ objectFit: "cover", borderRadius: "50%", background: "var(--image-surface)" }}
    />
  );
}

function ProfileForm({
  player,
  send,
  busy,
  close,
  onExit,
}: LiveProps & { player?: Profile; close: () => void; onExit: () => void }) {
  const uploadImage = useContext(ImageUploader);
  const [selected, setSelected] = useState(player?.games ?? []);
  const [handles, setHandles] = useState(player?.handles ?? {});
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("photo");
    setWorking(true);
    setError("");
    try {
      const photo = file instanceof File && file.size ? await uploadImage(file) : player?.photo;
      await send({
        type: "profile",
        name: form.get("name"),
        region: form.get("region"),
        photo,
        games: selected,
        handles: Object.fromEntries(selected.map((g) => [g, handles[g]?.trim() || ""])),
      });
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your profile.");
    } finally {
      setWorking(false);
    }
  }
  return (
    <form className="panel stack" onSubmit={save}>
      <h2>{player ? "Edit profile" : "Set up your profile"}</h2>
      <label>
        Display name
        <input
          required
          name="name"
          defaultValue={player?.name}
          minLength={3}
          maxLength={20}
          autoComplete="nickname"
        />
      </label>
      <label>
        City or region
        <input
          required
          name="region"
          defaultValue={player?.region}
          maxLength={60}
          autoComplete="address-level2"
        />
      </label>
      <label>
        Profile photo · JPG or PNG up to 5 MB
        <CropInput name="photo" />
      </label>
      <strong>Choose your main games</strong>
      <div className="row" style={{ flexWrap: "wrap" }}>
        {games.map((g) => {
          const active = selected.includes(g);
          return (
            <button
              key={g}
              type="button"
              className={active ? "primary" : ""}
              aria-pressed={active}
              onClick={() => setSelected(active ? selected.filter((v) => v !== g) : [...selected, g])}
            >
              {gameLabel(g)}
            </button>
          );
        })}
      </div>
      {selected.map((g) => (
        <label key={g}>
          {gameLabel(g)} ID · optional, visible to players
          <input
            maxLength={32}
            autoCapitalize="none"
            spellCheck={false}
            value={handles[g] || ""}
            onChange={(e) => setHandles({ ...handles, [g]: e.target.value })}
          />
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy || working || !selected.length}>
        {working ? "Saving…" : "Save profile"}
      </button>
      <button type="button" disabled={working} onClick={player ? close : onExit}>
        {player ? "Cancel" : "Sign out"}
      </button>
    </form>
  );
}

export function LivePassport({ state, uid, userId = uid, openSession }: Props) {
  const [filter, setFilter] = useState("");
  const sessions = new Map(state.sessions.map((s) => [s.id, s]));
  const stamps = (state.competition?.stamps ?? [])
    .filter((s) => s.userId === userId && sessions.has(s.sessionId))
    .sort((a, b) => b.at - a.at);
  const upcoming =
    uid === userId
      ? state.sessions.filter(
          (s) =>
            s.stamp &&
            s.start > Date.now() &&
            s.rsvps.some((r) => r.userId === uid && r.status === "going"),
        )
      : [];
  const options = new Set([
    ...stamps.map((s) => sessions.get(s.sessionId)!.game),
    ...upcoming.map((s) => s.game),
  ]);
  const visible = stamps.filter((s) => !filter || sessions.get(s.sessionId)?.game === filter);
  return (
    <section className="stack signed-passport">
      <div className="row">
        <h2>
          Passport · {stamps.length} {stamps.length === 1 ? "stamp" : "stamps"}
        </h2>
        {!!options.size && (
          <select
            aria-label="Filter stamps by game"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All games</option>
            {Array.from(options).map((g) => (
              <option key={g} value={g}>
                {gameLabel(g)}
              </option>
            ))}
          </select>
        )}
      </div>
      {!stamps.length && (
        <p className="muted">
          {uid === userId
            ? "Scan an event QR code to collect your first stamp."
            : "No stamps collected yet."}
        </p>
      )}
      <div className="passport-stamps me-passport">
        {upcoming
          .filter((s) => !filter || s.game === filter)
          .map((s) => (
            <button
              key={s.id}
              type="button"
              className="web-empty-stamp"
              style={{ overflowWrap: "anywhere", overflow: "hidden" }}
              onClick={() => openSession(s.id)}
            >
              + Upcoming
              <br />
              {s.name.slice(0, 20)}
            </button>
          ))}
        {visible.map((stamp) => {
          const s = sessions.get(stamp.sessionId)!;
          const event = state.competition?.events[s.id];
          const title = s.name + (event?.champion === userId ? " · Champion" : "");
          return (
            <Stamp
              key={s.id}
              title={title}
              date={date(s.start)}
              art={s.art || gameArt[s.game] || "gamepad.svg"}
            />
          );
        })}
      </div>
      {!!visible.length && (
        <details>
          <summary>Event details</summary>
          <div className="stack">
            {visible.map((stamp) => {
              const s = sessions.get(stamp.sessionId)!;
              const event = state.competition?.events[s.id];
              const lost = event?.matches.find(
                (m) =>
                  !m.pool &&
                  m.confirmedAt &&
                  m.result &&
                  ((m.a === userId && m.result[0] < m.result[1]) ||
                    (m.b === userId && m.result[1] < m.result[0])),
              );
              const lastRound = Math.max(
                0,
                ...(event?.matches.filter((m) => !m.pool).map((m) => m.round) ?? []),
              );
              const place =
                event?.champion === userId
                  ? " · Champion"
                  : lost && event?.champion
                    ? " · Place " + (2 ** (lastRound - lost.round) + 1)
                    : "";
              return (
                <button key={s.id} onClick={() => openSession(s.id)}>
                  {s.name} · {date(s.start)}
                  {place}
                </button>
              );
            })}
          </div>
        </details>
      )}
    </section>
  );
}

function friends(state: LiveState, id: string) {
  return state.social.friends
    .filter((f) => f.accepted && (f.from === id || f.to === id))
    .map((f) => (f.from === id ? f.to : f.from));
}

export function LiveProfile(props: Props) {
  const { state, uid, userId = uid, openSession, openPlayer, onExit } = props;
  const [editing, setEditing] = useState(false);
  const p = state.profiles[userId],
    own = userId === uid;
  if (own && (!p || editing))
    return <ProfileForm {...props} player={p} close={() => setEditing(false)} />;
  if (!p) return <p>Player unavailable.</p>;
  const history = matches(state, userId);
  const versus = history.filter((m) => m.opponent === uid);
  const recent = new Map<string, number>();
  for (const m of history)
    if (m.at > Date.now() - 90 * day) recent.set(m.opponent, 1 + (recent.get(m.opponent) ?? 0));
  const top = Array.from(recent)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const ratings = state.competition?.ratings.filter((r) => r.userId === userId) ?? [];
  const attended = state.sessions.filter((s) => s.rsvps.some((r) => r.userId === userId && r.checkedIn));
  const contacts = friends(state, userId);
  const mine = new Set(friends(state, uid));
  return (
    <div className="stack signed-profile">
      <section className="web-card web-profile-header">
        <Portrait player={p} />
        <div className="web-identity">
          <h1>{p.name}</h1>
          <p className="muted">
            {p.region} ? {contacts.length} friends
            {!own && " ? " + contacts.filter((id) => mine.has(id)).length + " mutual"}
          </p>
          <div className="signed-games">
            {p.games.map((g) => (
              <span className="web-badge" key={g}>
                {gameLabel(g)}
                {p.handles[g] && " ? " + p.handles[g]}
              </span>
            ))}
          </div>
        </div>
        <div className="web-profile-stats">
          <div>
            <strong>{attended.length}</strong>
            <small>Sessions</small>
          </div>
          <div>
            <strong>{history.length}</strong>
            <small>Matches</small>
          </div>
          <div>
            <strong>
              {state.competition?.stamps.filter((stamp) => stamp.userId === userId).length ?? 0}
            </strong>
            <small>Stamps</small>
          </div>
        </div>
        {own && (
          <div className="signed-actions">
            <button onClick={() => setEditing(true)}>Edit profile</button>
            <button onClick={onExit}>Sign out</button>
          </div>
        )}
      </section>
      <div className="web-columns">
        <LivePassport {...props} />
        <div className="stack">
          {!!versus.length && (
            <section className="panel stack">
              <h3>You vs {p.name}</h3>
              {Array.from(new Set(versus.map((m) => m.session.game))).map((g) => {
                const played = versus.filter((m) => m.session.game === g),
                  wins = played.filter((m) => !m.win).length;
                return (
                  <p key={g}>
                    {gameLabel(g)} · {wins} – {played.length - wins}
                  </p>
                );
              })}
            </section>
          )}
          {!!ratings.length && (
            <section className="panel stack">
              <h3>Ratings</h3>
              {ratings.map((r) => (
                <p key={r.clubId + r.game}>
                  {state.clubs.find((c) => c.id === r.clubId)?.name} · {gameLabel(r.game)} · {r.rating}
                </p>
              ))}
            </section>
          )}
          {!!top.length && (
            <section className="panel stack">
              <h3>Most played with · 90 days</h3>
              {top.map(([id, n]) => (
                <button key={id} onClick={() => openPlayer(id)}>
                  {state.profiles[id]?.name} · {n} games
                </button>
              ))}
            </section>
          )}
          <details>
            <summary>Match history · {history.length}</summary>
            <div className="stack">
              {history.map((m) => (
                <button key={m.id} onClick={() => openSession(m.session.id)}>
                  {m.session.name} · {m.score} – {m.other} vs {state.profiles[m.opponent]?.name} ·{" "}
                  {date(m.at)}
                </button>
              ))}
            </div>
          </details>
          <details>
            <summary>Sessions attended · {attended.length}</summary>
            <div className="stack">
              {attended.map((s) => (
                <button key={s.id} onClick={() => openSession(s.id)}>
                  {s.name} · {date(s.start)}
                </button>
              ))}
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

export function LiveRankings({ state, uid, openPlayer }: Props) {
  const [selected, setSelected] = useState("");
  const [game, setGame] = useState("");
  const [left, setLeft] = useState(uid);
  const [right, setRight] = useState("");
  const club = state.clubs.find((c) => c.id === selected) ?? state.clubs[0];
  const current = club?.games.includes(game) ? game : (club?.games[0] ?? games[0]);
  const rows = (state.competition?.ratings ?? [])
    .filter((r) => r.clubId === club?.id && r.game === current && r.played >= 5)
    .sort((a, b) => b.rating - a.rating || b.played - a.played);
  const players = Object.values(state.profiles).sort((a, b) => a.name.localeCompare(b.name));
  const head = matches(state, left).filter((m) => m.session.game === current && m.opponent === right);
  const wins = head.filter((m) => m.win).length;
  return (
    <div className="stack signed-rankings">
      <div className="signed-filters">
        <div>
          <h1>Rankings</h1>
          <p className="muted">
            Elo rating, updated after each confirmed result ? ranked after 5 matches
          </p>
        </div>
        {!!club && (
          <label>
            Community
            <select value={club.id} onChange={(e) => setSelected(e.target.value)}>
              {state.clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Game
          <select value={current} onChange={(e) => setGame(e.target.value)}>
            {(club?.games ?? games).map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="web-columns">
        <section className="web-table-wrap">
          <table aria-label="Leaderboard" className="web-ranking-table">
            <thead>
              <tr>
                {["#", "Player", "Rating", "7 days", "W?L", "Win %", "Last played"].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const delta = r.history
                  .filter((h) => h.at > Date.now() - 7 * day)
                  .reduce((n, h) => n + h.delta, 0);
                const player = state.profiles[r.userId];
                const record = matches(state, r.userId).filter(
                  (m) => m.session.clubId === club?.id && m.session.game === current,
                );
                const won = record.filter((m) => m.win).length;
                return (
                  <tr key={r.userId} data-current={uid === r.userId}>
                    <td>{i + 1}</td>
                    <th scope="row">
                      <button onClick={() => openPlayer(r.userId)}>
                        {player && <Portrait player={player} />}
                        <span>
                          {player?.name ?? "Player"}
                          {uid === r.userId && " (you)"}
                          <small>{r.played} matches</small>
                        </span>
                      </button>
                    </th>
                    <td>{r.rating.toLocaleString()}</td>
                    <td>
                      {delta > 0 ? "+" : ""}
                      {delta}
                    </td>
                    <td>
                      {won}?{record.length - won}
                    </td>
                    <td>{record.length ? Math.round((100 * won) / record.length) + "%" : "?"}</td>
                    <td>{record.length ? date(Math.max(...record.map((m) => m.at))) : "?"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length && <p className="empty-note">No ranked players yet.</p>}
        </section>
        <section className="panel stack">
          <h2>Head-to-head</h2>
          <select
            aria-label="First player"
            value={left}
            onChange={(e) => {
              setLeft(e.target.value);
              setRight("");
            }}
          >
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select aria-label="Opponent" value={right} onChange={(e) => setRight(e.target.value)}>
            <option value="">Choose opponent</option>
            {players
              .filter((p) => p.id !== left)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          {right && (
            <strong>
              {head.length
                ? wins + " – " + (head.length - wins) + " · all communities"
                : "No confirmed matches for this game."}
            </strong>
          )}
        </section>
      </div>
    </div>
  );
}
