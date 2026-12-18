"use client";

import { useState, useSyncExternalStore } from "react";
import Prototype from "./prototype";
import { Stamp, stamps, stampHistory } from "./stamp";
import "./web-frames.css";

type Layout = "mobile" | "web";
const desktopQuery = "(min-width: 1024px)";
const desktopStamps = [...stamps, ...stampHistory.filter(stamp => stamp.game === "Tōkon")];

function subscribeDesktop(callback: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function desktopSnapshot() {
  return window.matchMedia(desktopQuery).matches;
}

function mobileServerSnapshot() {
  return false;
}

export default function Home() {
  const [demo, setDemo] = useState(false);
  const [layoutOverride, setLayoutOverride] = useState<Layout>();
  const desktop = useSyncExternalStore(subscribeDesktop, desktopSnapshot, mobileServerSnapshot);
  const layout = layoutOverride ?? (desktop ? "web" : "mobile");
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [message, setMessage] = useState("");
  const title = { login: "Log in", signup: "Create an account", reset: "Send reset link" }[mode];

  function switchMode(nextMode: typeof mode) {
    setMode(nextMode);
    setMessage("");
  }

  function showAvailability() {
    setMessage("Account services are not connected in this preview.");
  }

  return (
    <div className="lobby-preview" data-layout={layout}>
      <button className="layout-switch" type="button" onClick={() => setLayoutOverride(layout === "mobile" ? "web" : "mobile")}>
        {layout === "mobile" ? "Switch to Web" : "Switch to Mobile"}
      </button>
      {demo ? <Prototype layout={layout} onExit={() => setDemo(false)} /> : (
    <main className="login" data-figma-frames={layout === "mobile" ? "72:7259" : "72:8322"}>
      {layout === "mobile" && <div className="frame-status login-status" aria-hidden="true"><b>9:41</b><span><i /><i /><i /></span></div>}
      <div className="login-brand-panel">
      <div className="stamps" role="group" aria-label="Preview event stamps">
        {(layout === "web" ? desktopStamps : stamps).map((stamp) => <Stamp key={stamp.title} {...stamp} />)}
      </div>
      <header className="brand">
        <h1>Lobby</h1>
        <p>Your local scene, all in one place.<span className="web-login-description"> Find sessions, run brackets, collect stamps.</span></p>
      </header>
      </div>
      <div className="login-fields">
      <header className="web-login-heading"><h2>{title}</h2><p>Welcome back to your scene.</p></header>
      <form key={mode} method="post" className="login-form" onSubmit={(event) => {
        event.preventDefault();
        showAvailability();
      }}>
        <label>
          Email
          <input name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        </label>
        {mode !== "reset" && (
          <label>
            Password
            <input
              name="password"
              type="password"
              placeholder="••••••••••"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={mode === "signup" ? 8 : undefined}
              required
            />
          </label>
        )}
        {mode === "login" && (
          <button className="text-button forgot" type="button" onClick={() => switchMode("reset")}>
            Forgot password?
          </button>
        )}
        <button className="primary" type="submit">{title}</button>
        {mode !== "reset" && (
          <>
            <div className="divider" aria-hidden="true">or</div>
            <button className="secondary" type="button" onClick={showAvailability}>
              Continue with Google
            </button>
          </>
        )}
        {message && <p className="status" role="status">{message}</p>}
      </form>
      <div className="signup">
        {mode === "login" ? (
          <>New here? <button className="text-button" type="button" onClick={() => switchMode("signup")}>Create an account</button></>
        ) : (
          <button className="text-button" type="button" onClick={() => switchMode("login")}>Back to log in</button>
        )}
      </div>
      <button className="secondary" type="button" onClick={() => setDemo(true)}>Explore demo</button>
      </div>
    </main>
      )}
    </div>
  );
}
