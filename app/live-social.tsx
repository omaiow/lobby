"use client";

import "./live-social.css";
import { useState, type FormEvent } from "react";
import { isOrganizer, type LiveProps, type LiveSession } from "./live-types";
import { participants, pools, series, type Room, type Team } from "./social-live";
import { CropInput } from "./crop-input";
import { useContext } from "react";
import { ImageUploader } from "./auth-upload";

type Props = LiveProps & { session?: LiveSession; view: "Friends" | "Teams"; playerId?: string };
type Dispatch = (type: string, payload?: Record<string, unknown>) => Promise<boolean>;

export function LiveSocial({ state, uid, send, busy, session, view, playerId }: Props) {
  const uploadImage = useContext(ImageUploader);
  const s = state.social;
  const [selected, select] = useState(playerId);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const act: Dispatch = async (type, payload = {}) => {
    setError("");
    try {
      await send({ type: "social." + type, session: session?.id, ...payload });
      return true;
    } catch {
      return false;
    }
  };
  const profile = (id: string) => state.profiles[id];
  const name = (id: string) => profile(id)?.name ?? "Player";
  const friends = (id: string) =>
    s.friends
      .filter((f) => f.accepted && [f.from, f.to].includes(id))
      .map((f) => (f.from === id ? f.to : f.from));
  const friendIds = new Set(friends(uid));
  const query = search.trim().toLowerCase();
  const people = Object.values(state.profiles).filter(
    (p) =>
      p.id !== uid &&
      (!query ||
        p.name.toLowerCase().includes(query) ||
        Object.values(p.handles).some((handle) => handle.toLowerCase().includes(query))),
  );
  const find = (
    <input
      type="search"
      aria-label="Find players"
      placeholder="Find players by name or in-game ID"
      value={search}
      onChange={(e) => setSearch(e.target.value)}
    />
  );
  const player = (id: string) => {
    const edge = s.friends.find((f) => [f.from, f.to].includes(id) && [f.from, f.to].includes(uid));
    const button = (type: string, label: string) => (
      <button
        className={type === "accept" || type === "request" ? "primary" : ""}
        aria-label={label + ": " + name(id)}
        onClick={() => act(type, { player: id })}
      >
        {label}
      </button>
    );
    return (
      <div className="row ls-player" key={id}>
        <button className="web-person-row" onClick={() => select(id)}>
          {profile(id)?.photo ? (
            <img width="36" height="36" alt="" src={profile(id).photo} />
          ) : (
            <span className="ls-initial">{name(id).slice(0, 1).toUpperCase()}</span>
          )}
          <span>
            <strong>{name(id)}</strong>
            <small>{profile(id)?.games.slice(0, 2).join(", ") || profile(id)?.region}</small>
          </span>
        </button>
        {id !== uid &&
          (!edge ? (
            button("request", "Add friend")
          ) : edge.accepted ? (
            button("remove", "Unfriend")
          ) : edge.to === uid ? (
            <>
              {button("accept", "Accept")}
              {button("ignore", "Ignore")}
            </>
          ) : (
            button("remove", "Cancel request")
          ))}
      </div>
    );
  };
  function history(id: string) {
    const matches = Object.values(state.competition?.events ?? {})
      .flatMap((e) => e.matches)
      .filter((m) => m.confirmedAt && m.result && (m.a === id || m.b === id));
    const shared = new Map<string, number>();
    for (const m of matches)
      if (m.confirmedAt! > Date.now() - 90 * 86400000) {
        const other = m.a === id ? m.b : m.a;
        shared.set(other, (shared.get(other) ?? 0) + 1);
      }
    const head = id === uid ? [] : matches.filter((m) => [m.a, m.b].includes(uid));
    const wins = head.filter((m) =>
      m.a === uid ? m.result![0] > m.result![1] : m.result![1] > m.result![0],
    ).length;
    const stamps = state.competition?.stamps.filter((x) => x.userId === id).slice(0, 5) ?? [];
    return (
      <>
        {head.length > 0 && (
          <p>
            You vs {name(id)} · {wins}–{head.length - wins}
          </p>
        )}
        <h3>Most played with</h3>
        {shared.size === 0 && <small>No confirmed matches in the past 90 days.</small>}
        {[...shared.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([other, n]) => (
            <button key={other} onClick={() => select(other)}>
              {name(other)} · {n} matches
            </button>
          ))}
        {stamps.length > 0 && (
          <>
            <h3>Recent stamps</h3>
            {stamps.map((x) => (
              <small key={x.sessionId}>
                {state.sessions.find((e) => e.id === x.sessionId)?.name} ·{" "}
                {new Date(x.at).toLocaleDateString()}
              </small>
            ))}
          </>
        )}
      </>
    );
  }
  const current = selected && profile(selected);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form);
    const file = data.get("logo") as File;
    setSaving(true);
    try {
      const logo = file.size ? await uploadImage(file) : "";
      if (
        await act("create", {
          name: data.get("name"),
          game: data.get("game"),
          tag: data.get("tag"),
          logo,
        })
      )
        form.reset();
    } catch {
      setError("Could not upload the logo. Try another image.");
    } finally {
      setSaving(false);
    }
  }
  const mine = s.teams.filter((t) => t.roster.some((m) => m.uid === uid));
  const invitations = s.teams.filter((t) => t.invites.includes(uid));
  const teamCard = (t: Team) => {
    const captain = t.captain === uid;
    return (
      <section key={t.id} className="web-card stack">
        <div className="row">
          {t.logo && <img width="56" height="56" src={t.logo} alt="" />}
          <h3>
            {t.name} · {t.tag}
          </h3>
        </div>
        <p>
          {t.game} · {t.rating} rating · {t.wins}W {t.losses}L
        </p>
        <small>Captain · {name(t.captain)}</small>
        {t.roster.map((m) =>
          captain ? (
            <form
              className="row"
              key={m.uid}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void act("member", {
                  team: t.id,
                  player: m.uid,
                  role: data.get("role"),
                  starter: data.has("starter"),
                });
              }}
            >
              <label>
                {name(m.uid)}
                <input name="role" defaultValue={m.role} maxLength={24} required />
              </label>
              <label>
                <input type="checkbox" name="starter" defaultChecked={m.starter} /> Starter
              </label>
              <button>Save</button>
            </form>
          ) : (
            <small key={m.uid}>
              {name(m.uid)} · {m.role} · {m.starter ? "Starter" : "Sub"}
            </small>
          ),
        )}
        {captain && (
          <details>
            <summary>Invite players</summary>
            {find}
            {people
              .filter((p) => !t.roster.some((m) => m.uid === p.id))
              .slice(0, 20)
              .map((p) => (
                <button
                  key={p.id}
                  disabled={t.invites.includes(p.id)}
                  onClick={() => act("invite", { team: t.id, player: p.id })}
                >
                  {t.invites.includes(p.id) ? "Invited" : "Invite"} {p.name}
                </button>
              ))}
          </details>
        )}
      </section>
    );
  };

  const requests = s.friends.filter((f) => !f.accepted && f.to === uid);
  const teams = (
    <>
      {invitations.map((t) => (
        <div className="row" key={t.id}>
          {t.name} · {t.game}
          <button onClick={() => act("join", { team: t.id })}>Join</button>
          <button onClick={() => act("decline", { team: t.id })}>Decline</button>
        </div>
      ))}
      <div className="ls-team-cards">{mine.map(teamCard)}</div>
      <form className="web-card stack" onSubmit={create}>
        <h3>Create team</h3>
        <label>
          Team name
          <input required name="name" maxLength={40} />
        </label>
        <label>
          Tag
          <input required name="tag" maxLength={4} autoCapitalize="characters" spellCheck={false} pattern="[A-Za-z]{2,4}" placeholder="2–4 letters" />
        </label>
        <label>
          Game
          <select name="game">
            {Object.keys(pools).map((game) => (
              <option key={game}>{game}</option>
            ))}
          </select>
        </label>
        <label>
          Logo
          <CropInput name="logo" />
        </label>
        <button className="primary">Create team</button>
      </form>
      <details>
        <summary>Browse teams</summary>
        {s.teams.filter((t) => !mine.includes(t)).map(teamCard)}
      </details>
    </>
  );
  return (
    <fieldset
      className={session ? "stack" : "stack ls-social"}
      style={{ minWidth: 0, border: 0, padding: 0, margin: 0 }}
      disabled={busy || saving}
    >
      {error && <p role="alert">{error}</p>}
      {session ? (
        <Registration {...{ session, uid, state, act, mine }} />
      ) : view === "Teams" ? (
        <>
          <header className="web-heading">
            <div>
              <h1>Teams</h1>
              <p>
                {mine.length} {mine.length === 1 ? "team" : "teams"} · {invitations.length} {invitations.length === 1 ? "invitation" : "invitations"}
              </p>
            </div>
          </header>
          {teams}
        </>
      ) : current ? (
        <section className="panel stack">
          <button onClick={() => select(undefined)}>Back to friends</button>
          {player(current.id)}
          <p>
            {current.region} · {friends(current.id).filter((id) => friendIds.has(id)).length}{" "}
            mutual friends
          </p>
          {Object.entries(current.handles).map(([g, h]) => (
            <small key={g}>
              {g} · {h}
            </small>
          ))}
          {state.competition?.ratings
            .filter((r) => r.userId === current.id)
            .map((r) => (
              <p key={r.clubId + r.game}>
                {state.clubs.find((c) => c.id === r.clubId)?.name} · {r.game} · {r.rating}
              </p>
            ))}
          {history(current.id)}
        </section>
      ) : (
        <>
          <header className="web-heading">
            <div>
              <h1>Friends</h1>
              <p>
                {friendIds.size} {friendIds.size === 1 ? "friend" : "friends"} · {mine.length} {mine.length === 1 ? "team" : "teams"} · {requests.length} {requests.length === 1 ? "request" : "requests"}
              </p>
            </div>
            <div className="web-heading-actions">
              <label className="prototype-search">{find}</label>
              <button
                className="primary"
                onClick={() =>
                  document.querySelector<HTMLInputElement>(".ls-social .prototype-search input")?.focus()
                }
              >
                Add friend
              </button>
            </div>
          </header>
          {query && (
            <section className="web-card stack">
              <h3>Players</h3>
              {people.length ? people.map((p) => player(p.id)) : <p>No players found.</p>}
            </section>
          )}
          <div className="web-social-columns">
            <aside className="web-rail">
              <section className="web-card stack">
                <h3>Requests · {requests.length}</h3>
                {requests.map((f) => player(f.from))}
                {!requests.length && <p className="empty-note">No pending requests.</p>}
              </section>
              <section className="web-card stack">{history(uid)}</section>
            </aside>
            <section className="web-card stack">
              <h3>Friends · {friendIds.size}</h3>
              {Array.from(friendIds, player)}
              {!friendIds.size && <p>Search for a player to add a friend.</p>}
            </section>
            <aside className="web-rail">
              <section className="web-card stack">
                <h3>My teams</h3>
                {mine.map((t) => (
                  <button
                    className="web-person-row"
                    key={t.id}
                    onClick={() => (window.location.hash = "Teams")}
                  >
                    {t.logo ? (
                      <img width="36" height="36" src={t.logo} alt="" />
                    ) : (
                      <span className="ls-initial">{t.tag}</span>
                    )}
                    <span>
                      <strong>{t.name}</strong>
                      <small>{t.game}</small>
                    </span>
                  </button>
                ))}
                {!mine.length && <p>You haven't joined a team yet.</p>}
                <button onClick={() => (window.location.hash = "Teams")}>
                  {mine.length ? "Manage teams" : "Create team"}
                </button>
              </section>
            </aside>
          </div>
        </>
      )}
    </fieldset>
  );
}

type EventProps = Pick<Props, "uid" | "state"> & { session: LiveSession; act: Dispatch };
function Registration({ session, uid, state, act, mine }: EventProps & { mine: Team[] }) {
  const s = state.social;
  const entries = s.entries.filter((e) => e.session === session.id);
  const rooms = s.rooms.filter((r) => r.session === session.id);
  const canStart = isOrganizer(state, uid, session);
  const confirmed = entries.filter((e) => e.confirmed.length === 5).length;
  const open = !rooms.length && session.end > Date.now();
  const available = mine.filter(
    (t) => t.game === session.game && t.captain === uid && !entries.some((e) => e.team === t.id),
  );
  return (
    <>
      <section className="panel stack">
        <h3>
          Teams · {confirmed} confirmed / {session.capacity}
        </h3>
        {entries.map((e) => (
          <div key={e.team} className="stack">
            <strong>
              {s.teams.find((t) => t.id === e.team)?.name} · {e.confirmed.length}/5 ready
            </strong>
            {e.players.includes(uid) && (
              <>
                <small>
                  {e.players
                    .map((id) => state.profiles[id].name + (e.confirmed.includes(id) ? " ✓" : ""))
                    .join(", ")}
                </small>
                {open && (
                  <div className="row">
                    {!e.confirmed.includes(uid) && (
                      <button className="primary" onClick={() => act("confirm", { team: e.team })}>
                        Confirm place
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (window.confirm("Withdraw this entire team from the session?"))
                          void act("withdraw", { team: e.team });
                      }}
                    >
                      Withdraw lineup
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
        {open &&
          entries.length < session.capacity &&
          !entries.some((e) => e.players.includes(uid)) &&
          (available.length ? (
            available.map((t) => (
              <form
                key={t.id}
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const players = [uid, ...new FormData(e.currentTarget).getAll("player")];
                  void act("register", { team: t.id, players });
                }}
              >
                <h3>Register {t.name}</h3>
                <p>Choose four starters to join you. Each player must confirm, including you.</p>
                {t.roster
                  .filter((m) => m.uid !== uid)
                  .map((m) => (
                    <label key={m.uid} className="row">
                      <input type="checkbox" name="player" value={m.uid} defaultChecked={m.starter} />
                      {state.profiles[m.uid].name} · {m.role}
                    </label>
                  ))}
                <button disabled={t.roster.length < 5}>Submit lineup</button>
              </form>
            ))
          ) : (
            <p>A captain can register a team from {session.game}. Create or join one in Teams.</p>
          ))}
        {canStart && open && (
          <button
            disabled={confirmed < 2}
            onClick={() => {
              if (window.confirm("Close registration and start with confirmed teams only?"))
                void act("start");
            }}
          >
            Start bracket
          </button>
        )}
      </section>
      {rooms.map((room) => (
        <SeriesRoom key={room.id} {...{ room, session, state, uid, act }} />
      ))}
    </>
  );
}

function SeriesRoom({ room, session, state, uid, act }: EventProps & { room: Room }) {
  const s = state.social;
  const teams = room.teams.map((id) => s.teams.find((t) => t.id === id)!);
  const playing = participants(s, room);
  const captain = teams.findIndex((t) => t.captain === uid);
  const mlbb = session.game === "Mobile Legends: Bang Bang";
  const maps = series(session.game, room.veto);
  const vetoing = !mlbb && room.veto.length < 4;
  const ready = room.approved || room.ready.length === 10;
  const report = room.report;
  const send = (type: string, payload = {}) => act(type, { room: room.id, ...payload });
  return (
    <section className="panel stack">
      <h3>
        Round {room.round} · {teams.map((t) => t.name).join(" vs ")}
      </h3>
      {room.winner && (
        <strong>
          {teams.find((t) => t.id === room.winner)?.name}{" "}
          {teams.length === 1 ? "advances by bye" : "won"}
        </strong>
      )}
      {report && (
        <>
          {report.scores.map((pair, i) => (
            <p key={i}>
              {maps[i]} · {pair.join(" – ")}
            </p>
          ))}
          {report.mvp && <p>MVP · {state.profiles[report.mvp].name}</p>}
          {!room.winner &&
            (captain >= 0 && report.by !== uid ? (
              <div className="row">
                <button
                  className="primary"
                  onClick={() => send("verify", { report: JSON.stringify(report) })}
                >
                  Confirm result
                </button>
                <button onClick={() => send("reject", { report: JSON.stringify(report) })}>
                  Reject result
                </button>
              </div>
            ) : (
              <p>Waiting for the other captain to confirm.</p>
            ))}
        </>
      )}
      {!room.winner && !report && (
        <>
          <p>
            {room.ready.length}/10 players ready {room.approved && "· Organizer approved start"}
          </p>
          {!ready && isOrganizer(state, uid, session) && (
            <button onClick={() => send("approve")}>Allow early start</button>
          )}
          {playing.includes(uid) && (
            <>
              {!room.ready.includes(uid) && <button onClick={() => send("ready")}>Ready up</button>}
              {room.code && <p>Party code · {room.code}</p>}
              {captain >= 0 && session.online && (
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send("code", { code: new FormData(e.currentTarget).get("code") });
                  }}
                >
                  <label>
                    Party code
                    <input
                      name="code"
                      required
                      maxLength={48}
                      autoCapitalize="none"
                      spellCheck={false}
                      autoComplete="off"
                    />
                  </label>
                  <button>Share with match players</button>
                </form>
              )}
              {room.veto.map((map, i) => (
                <small key={map}>
                  {teams[i % 2].tag} {i < 2 ? "banned" : "picked"} {map}
                </small>
              ))}
              {vetoing ? (
                <>
                  <strong>
                    {teams[room.veto.length % 2].tag} to {room.veto.length < 2 ? "ban" : "pick"}
                  </strong>
                  <div className="row">
                    {pools[session.game]
                      .filter((m) => !room.veto.includes(m))
                      .map((map) => (
                        <button
                          key={map}
                          disabled={captain !== room.veto.length % 2}
                          onClick={() => send("veto", { map })}
                        >
                          {map}
                        </button>
                      ))}
                  </div>
                </>
              ) : ready && captain >= 0 ? (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    const scores = maps
                      .map((_, i) => teams.map((t) => data.get(t.id + i)))
                      .filter((row) => row.some(Boolean))
                      .map((row) => row.map((v) => (v === "" ? null : Number(v))));
                    void send("report", { scores, mvp: data.get("mvp") });
                  }}
                >
                  <p>
                    Best of three · Leave the last map empty for a sweep.{" "}
                    {mlbb && "Enter 1 for a win and 0 for a loss."}
                  </p>
                  {maps.map((map, i) => (
                    <div key={map}>
                      <strong>{map}</strong>
                      <div className="row">
                        {teams.map((t) => (
                          <label key={t.id}>
                            {t.tag}
                            <input
                              type="number"
                              min={0}
                              max={mlbb ? 1 : 99}
                              name={t.id + i}
                              required={i < 2}
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  <label>
                    MVP
                    <select name="mvp">
                      <option value="">Optional</option>
                      {playing.map((id) => (
                        <option key={id} value={id}>
                          {state.profiles[id].name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button>Report series</button>
                </form>
              ) : (
                <p>{maps.join(" · ")}</p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
