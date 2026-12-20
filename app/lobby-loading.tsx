import "./lobby-loading.css";
import { useRef, useEffect } from "react";

export function LobbyLoading({
  label = "Opening Lobby",
  error,
  retry,
  exit,
}: {
  label?: string;
  error?: string;
  retry?: () => void;
  exit?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) heading.current?.focus();
    else if (label === "Reconnecting") status.current?.focus();
  }, [error, label]);
  return (
    <main className="lobby-loading" data-failed={!!error}>
      <div className="load-lockup">
        <div className="load-print" aria-hidden="true">
          <svg viewBox="0 0 100 100" width="100" height="100">
            <defs>
              <mask id="load-perforations">
                <rect width="100" height="100" fill="white" />
                {[0, 90, 180, 270].map((angle) => (
                  <g key={angle} transform={"rotate(" + angle + " 50 50)"}>
                    {Array.from({ length: 10 }, (_, i) => (
                      <circle key={i} cx={5 + i * 10} cy="0" r="3.1" />
                    ))}
                  </g>
                ))}
              </mask>
            </defs>
            <g mask="url(#load-perforations)">
              <rect width="100" height="100" fill="var(--stamp-paper)" />
              <rect x="10" y="10" width="80" height="80" rx="3" fill="var(--primary)" />
              <path d="M10 68 68 10h22v8L18 90h-8Z" fill="var(--stamp-paper)" opacity=".32" />
              <path
                d="M19 68 25 38Q27 29 37 29h26q10 0 12 9l6 30q0 7-7 7-4 0-14-13H40Q30 75 26 75q-7 0-7-7Z"
                fill="var(--background)"
              />
              <path d="M37 39v16m-8-8h16" stroke="var(--stamp-paper)" strokeWidth="5" />
              <circle cx="60" cy="51" r="4" fill="var(--primary)" />
              <circle cx="69" cy="43" r="4" fill="var(--stamp-paper)" />
            </g>
          </svg>
        </div>
        <div className="load-brand">Lobby</div>
      </div>
      {error ? (
        <div className="load-recovery">
          <h1 tabIndex={-1} ref={heading}>
            Couldn’t load Lobby
          </h1>
          <p role="alert">{error}</p>
          <button className="primary" onClick={retry}>
            Retry
          </button>
          <button className="secondary" onClick={exit}>
            Sign out
          </button>
        </div>
      ) : (
        <p tabIndex={-1} ref={status} role="status">
          {label}
          <span className="load-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </p>
      )}
    </main>
  );
}
