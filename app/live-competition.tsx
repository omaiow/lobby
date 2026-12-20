"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { LiveProps, LiveSession } from "./live-types";

type Props = LiveProps & { session: LiveSession; organizer: boolean };

function StampCodes({ state, session, uid, organizer, send, busy }: Props) {
  const [mode, setMode] = useState<"show" | "scan" | null>(null);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const currentSend = useRef(send);
  useEffect(() => {
    currentSend.current = send;
  }, [send]);
  const owned = state.competition?.stamps.some((s) => s.sessionId === session.id && s.userId === uid);
  const open = Date.now() >= session.start && Date.now() < session.end + 7200000;
  useEffect(() => {
    if (!open || !mode || (owned && mode === "scan")) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout>;
    setError("");
    setToken("");
    async function refresh() {
      if (cancelled) return;
      setToken("");
      try {
        const result = await currentSend.current({ type: "comp:qr", sessionId: session.id });
        if (cancelled) return;
        if (!result?.token) throw new Error("Could not load a stamp code.");
        setToken(result.token);
        const expires = Number(result.token.split(":")[2]);
        timer = setTimeout(refresh, Math.max(10000, Math.min(29500, expires - Date.now() - 500)));
      } catch {
        if (!cancelled) setError("Could not load a code. Close and retry.");
      }
    }
    async function scan() {
      try {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        if (cancelled || !video.current) return;
        let captured = false;
        const controls = await new BrowserQRCodeReader().decodeFromVideoDevice(
          undefined,
          video.current,
          (result, _, camera) => {
            if (cancelled || !result || captured) return;
            captured = true;
            camera.stop();
            setMode(null);
            void currentSend
              .current({ type: "comp:claim", sessionId: session.id, token: result.getText() })
              .catch(() => {});
          },
        );
        stop = () => controls.stop();
        if (cancelled) stop();
      } catch {
        if (!cancelled)
          setError("Camera unavailable. Allow camera access over HTTPS or paste the stamp code.");
      }
    }
    if (mode === "show") void refresh();
    else void scan();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stop?.();
    };
  }, [mode, session.id, open, owned]);
  return (
    <section id="tool-stamp" className="panel stack">
      <h3>Event stamp</h3>
      {owned && <p>Collected · In your Passport</p>}
      {!open ? (
        <p>
          Claim from {new Date(session.start).toLocaleString()} until{" "}
          {new Date(session.end + 7200000).toLocaleString()}.
        </p>
      ) : (
        <>
          <div className="row">
            {organizer && (
              <button disabled={busy} onClick={() => setMode(mode === "show" ? null : "show")}>
                {mode === "show" ? "Close QR" : "Show QR"}
              </button>
            )}
            {!owned && (
              <button disabled={busy} onClick={() => setMode(mode === "scan" ? null : "scan")}>
                {mode === "scan" ? "Close scanner" : "Scan stamp"}
              </button>
            )}
          </div>
          {mode && error && <p role="alert">{error}</p>}
          {mode === "show" && token && (
            <>
              <QRCodeSVG
                value={token}
                size={256}
                marginSize={4}
                style={{ maxWidth: "100%", height: "auto" }}
              />
              <small>Rotates every 30 seconds</small>
              <label>
                Stamp code
                <input readOnly value={token} onFocus={(e) => e.currentTarget.select()} />
              </label>
            </>
          )}
          {mode === "scan" && !owned && (
            <>
              <video ref={video} playsInline muted style={{ width: "100%", maxHeight: 320 }} />
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const value = new FormData(e.currentTarget).get("code");
                  setMode(null);
                  void send({
                    type: "comp:claim",
                    sessionId: session.id,
                    token: String(value).trim(),
                  }).catch(() => {});
                }}
              >
                <label>
                  Or paste the organizer’s code
                  <input
                    required
                    name="code"
                    maxLength={256}
                    autoCapitalize="none"
                    spellCheck={false}
                    autoComplete="off"
                  />
                </label>
                <button disabled={busy}>Claim stamp</button>
              </form>
            </>
          )}
        </>
      )}
    </section>
  );
}

export function LiveCompetition(props: Props) {
  const { state, session, organizer, uid, send, busy } = props;
  const event = state.competition?.events[session.id];
  const stations = event?.stations ?? [];
  const matches = event?.matches ?? [];
  const available = stations.filter((s) => !s.match && !s.casual);
  const attendees = session.rsvps.filter((r) => r.status === "going");
  const checked = attendees.filter((r) => r.checkedIn);
  const name = (id: string) => state.profiles[id]?.name ?? "Player";
  const label = (m: (typeof matches)[number]) => name(m.a) + " vs " + name(m.b);
  const act = (type: string, data: Record<string, unknown> = {}) =>
    void send({ type: "comp:" + type, sessionId: session.id, ...data }).catch(() => {});
  const rating = (id: string) =>
    state.competition?.ratings.find(
      (r) => r.clubId === session.clubId && r.game === session.game && r.userId === id,
    )?.rating ?? 1500;
  const [manual, setManual] = useState<string[]>([]);
  const seeds = checked.map((r) => r.userId).sort((a, b) => rating(b) - rating(a));
  const ordered = manual
    .filter((id) => seeds.includes(id))
    .concat(seeds.filter((id) => !manual.includes(id)));
  const individual = session.teamSize <= 1 && session.format !== "Casual";
  return (
    <div className="stack">
      {session.stamp && <StampCodes key={session.id} {...props} />}
      {organizer && (
        <details id="tool-checkin" className="panel">
          <summary>
            Check-in · {checked.length} / {attendees.length}
          </summary>
          {!attendees.length && <p>No confirmed attendees.</p>}
          {attendees.map((r) => (
            <div className="row" key={r.userId}>
              <strong>{name(r.userId)}</strong>
              {r.setup && (
                <small>
                  {r.setup.platform} · {r.setup.display} · {r.setup.controllers} controllers
                </small>
              )}
              {session.fee > 0 && (
                <button
                  disabled={busy}
                  aria-pressed={r.paid}
                  onClick={() => act("paid", { userId: r.userId, value: !r.paid })}
                >
                  {r.paid ? "Paid" : "Mark paid"}
                </button>
              )}
              <button
                disabled={
                  busy ||
                  (r.checkedIn && (!!event?.format || stations.some((st) => st.owner === r.userId)))
                }
                aria-pressed={r.checkedIn}
                onClick={() => act("check", { userId: r.userId, value: !r.checkedIn })}
              >
                {r.checkedIn ? "Undo check-in" : "Check in"}
              </button>
            </div>
          ))}
        </details>
      )}
      {!session.online && (
        <section id="tool-stations" className="panel stack">
          <h3>Station board · {available.length} free</h3>
          {!stations.length && <p className="empty-note">No stations yet.</p>}
          {stations.map((st) => {
            const m = matches.find((m) => m.id === st.match);
            const data = { number: st.number, matchId: st.match };
            return (
              <div className="row" key={st.number}>
                <strong>Station {st.number}</strong>
                <span>{st.owner ? name(st.owner) : "Venue"}</span>
                <span>
                  {m
                    ? (st.active ? "In use · " : "Called · ") + label(m)
                    : st.casual
                      ? "Casuals"
                      : "Free"}
                </span>
                {organizer && (
                  <>
                    {m && !st.active && (
                      <button disabled={busy} onClick={() => act("start", data)}>
                        Start
                      </button>
                    )}
                    {m || st.casual ? (
                      <button disabled={busy} onClick={() => act("release", data)}>
                        Free up
                      </button>
                    ) : (
                      <>
                        <button disabled={busy} onClick={() => act("casual", data)}>
                          Casuals
                        </button>
                        <button disabled={busy} onClick={() => act("remove", data)}>
                          Remove
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            );
          })}
          {organizer && (
            <form
              key={stations.length}
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                act("station", { number: Number(d.get("number")), userId: d.get("owner") });
              }}
            >
              <label>
                Station number
                <input
                  type="number"
                  required
                  name="number"
                  min={1}
                  max={999}
                  defaultValue={Math.max(0, ...stations.map((s) => s.number)) + 1}
                />
              </label>
              <label>
                Arrived setup
                <select name="owner">
                  <option value="">Venue</option>
                  {checked
                    .filter((r) => r.setup && !stations.some((st) => st.owner === r.userId))
                    .map((r) => (
                      <option key={r.userId} value={r.userId}>
                        {name(r.userId)} · {r.setup?.platform}
                      </option>
                    ))}
                </select>
              </label>
              <button disabled={busy}>Add station</button>
            </form>
          )}
        </section>
      )}
      {individual && (
        <section className="panel stack">
          <h3>{session.format} · Best of 3</h3>
          {!event?.format && <p>Waiting for bracket · {checked.length} checked in</p>}
          {!event?.format && organizer && (
            <>
              <details>
                <summary>Adjust seeds</summary>
                {ordered.map((id, i) => (
                  <div className="row" key={id}>
                    <span>
                      {i + 1}. {name(id)} · {rating(id)}
                    </span>
                    <button
                      disabled={!i}
                      onClick={() => {
                        const next = [...ordered];
                        next.splice(i, 1);
                        next.splice(i - 1, 0, id);
                        setManual(next);
                      }}
                    >
                      Move up
                    </button>
                  </div>
                ))}
                <button onClick={() => setManual([])}>Reset by rating</button>
              </details>
              <button
                className="primary"
                disabled={busy || seeds.length < (session.format === "Round robin" ? 3 : 2)}
                onClick={() => act("generate", { seeds: ordered })}
              >
                Generate and lock bracket
              </button>
            </>
          )}
          {event?.champion && <strong>Winner · {name(event.champion)}</strong>}
          {matches.map((m) => {
            const data = { matchId: m.id };
            const participant = m.a === uid || m.b === uid;
            const assigned = stations.find((st) => st.match === m.id);
            const canScore = !m.result && (m.disputed ? organizer : participant && !m.report);
            return (
              <div className="panel stack" key={m.id}>
                <small>
                  {m.pool ? "Pool " + m.pool : "Round " + m.round}
                  {assigned ? " · Station " + assigned.number : ""}
                </small>
                <strong>{m.b ? label(m) : name(m.a) + " · Bye"}</strong>
                {m.b && m.result ? (
                  <span>
                    {m.result.join(" – ")} · {name(m.result[0] > m.result[1] ? m.a : m.b)} wins
                  </span>
                ) : (
                  m.report && (
                    <span>
                      {m.report.join(" – ")} · {m.disputed ? "Disputed" : "Awaiting confirmation"}
                    </span>
                  )
                )}
                {!assigned && organizer && !m.result && !m.report && available.length > 0 && (
                  <form
                    className="row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      act("call", {
                        ...data,
                        number: Number(new FormData(e.currentTarget).get("number")),
                      });
                    }}
                  >
                    <select aria-label="Choose station" name="number">
                      {available.map((st) => (
                        <option key={st.number} value={st.number}>
                          Station {st.number}
                        </option>
                      ))}
                    </select>
                    <button disabled={busy}>Call match</button>
                  </form>
                )}
                {canScore && (
                  <form
                    className="row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      act(m.disputed ? "resolve" : "report", {
                        ...data,
                        a: Number(form.get("a")),
                        b: Number(form.get("b")),
                      });
                    }}
                  >
                    <label>
                      {name(m.a)}
                      <input type="number" name="a" min={0} max={2} required />
                    </label>
                    <label>
                      {name(m.b)}
                      <input type="number" name="b" min={0} max={2} required />
                    </label>
                    <button disabled={busy}>{m.disputed ? "Resolve dispute" : "Report score"}</button>
                  </form>
                )}
                {participant && m.by !== uid && m.report && !m.disputed && !m.result && (
                  <div className="row">
                    <button disabled={busy} onClick={() => act("confirm", data)}>
                      Confirm
                    </button>
                    <button disabled={busy} onClick={() => act("dispute", data)}>
                      Dispute
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
