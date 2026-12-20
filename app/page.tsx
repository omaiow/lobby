"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { finishAuthRedirect, getSupabase } from "./auth-client";
import { LobbyLoading } from "./lobby-loading";
import dynamic from "next/dynamic";
import "./auth.css";
import "./mobile-event-frames.css";
import "./mobile-social-frames.css";
import "./motion.css";
import { Stamp, stamps, stampHistory } from "./stamp";
import "./web-frames.css";

const LiveLobby = dynamic(() => import("./live-lobby").then((module) => module.LiveLobby), {
  loading: () => <LobbyLoading />,
});

type Layout = "mobile" | "web";
const desktopQuery = "(min-width: 1024px)";
const desktopStamps = [...stamps, ...stampHistory.filter((stamp) => stamp.game === "Tōkon")];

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
  const layout = desktop ? "web" : "mobile";
  const demoLayout = layoutOverride ?? layout;
  const [mode, setMode] = useState<"login" | "signup" | "reset" | "update">("login");
  const [message, setMessage] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<"google" | "logout" | typeof mode>();
  const busy = !!pending;
  const [canSubmit, setCanSubmit] = useState(false);
  const title = {
    login: "Log in",
    signup: "Create an account",
    reset: "Send reset link",
    update: "Save password",
  }[mode];

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    async function initialize() {
      try {
        const supabase = getSupabase();
        if (!supabase) return;
        try {
          await finishAuthRedirect(supabase);
        } catch (error) {
          if (active) setMessage(error instanceof Error ? error.message : "Please retry sign-in.");
        }
        if (!active) return;
        const recovery = new URLSearchParams(window.location.search).get("recovery") === "1";
        const { data } = supabase.auth.onAuthStateChange((event, next) => {
          if (!active) return;
          setSession(next);
          if (event === "INITIAL_SESSION") {
            if (recovery && next) setMode("update");
            if (recovery && !next) window.history.replaceState(window.history.state, "", "/");
            setReady(true);
          }
          if (event === "SIGNED_OUT") {
            setMode("login");
            setCanSubmit(false);
            setMessage("");
          }
        });
        unsubscribe = () => data.subscription.unsubscribe();
      } catch (error) {
        if (active)
          setMessage(error instanceof Error ? error.message : "Could not restore your session.");
      }
    }
    void initialize().then(() => {
      if (active && !unsubscribe) setReady(true);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  function switchMode(nextMode: typeof mode) {
    setMode(nextMode);
    setCanSubmit(false);
    setMessage("");
  }

  async function authenticate(action: typeof mode | "google" | "logout", form?: FormData) {
    if (busy) return;
    setPending(action);
    setMessage("");
    try {
      const supabase = getSupabase();
      if (!supabase) {
        setMessage("Account services are not configured yet. You can still explore the demo.");
        return;
      }
      const auth = supabase.auth;
      const email = String(form?.get("email") ?? "").trim();
      const password = String(form?.get("password") ?? "");
      const home = window.location.origin + "/";
      if (action === "google") {
        const { error } = await auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: home },
        });
        if (error) throw error;
      } else if (action === "login") {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (action === "signup") {
        const { data, error } = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: home },
        });
        if (error) throw error;
        if (!data.session) {
          switchMode("login");
          setMessage("Check your email to confirm your account in this browser.");
        }
      } else if (action === "reset") {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: home + "?recovery=1" });
        if (error) throw error;
        setMessage("If the account exists, open the reset link in this browser.");
      } else if (action === "update") {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        window.history.replaceState(window.history.state, "", "/");
        switchMode("login");
      } else {
        const { error } = await auth.signOut({ scope: "local" });
        if (error) throw error;
        window.history.replaceState(window.history.state, "", "/");
        switchMode("login");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not connect. Try again.");
    } finally {
      setPending(undefined);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void authenticate(mode, new FormData(event.currentTarget));
  }

  if (ready && demo && !session) {
    return (
      <div className="lobby-preview" data-layout={demoLayout}>
        <button
          className="layout-switch"
          type="button"
          onClick={() => setLayoutOverride(demoLayout === "mobile" ? "web" : "mobile")}
        >
          {demoLayout === "mobile" ? "Switch to Web" : "Switch to Mobile"}
        </button>
        <LiveLobby
          key="demo"
          layout={demoLayout}
          onExit={() => {
            setDemo(false);
            setLayoutOverride(undefined);
          }}
        />
      </div>
    );
  }

  return (
    <div className="lobby-preview" data-layout={layout}>
      {!ready ? (
        <LobbyLoading />
      ) : session && mode !== "update" ? (
        <>
          {message && (
            <p className="auth-alert" role="alert">
              {message}
            </p>
          )}
          <LiveLobby
            key={session.user.id}
            user={session.user}
            layout={layout}
            onExit={() => void authenticate("logout")}
          />
        </>
      ) : (
        <main className="login" data-figma-frames={layout === "mobile" ? "72:7259" : "72:8322"}>
          <div className="login-brand-panel">
            <div className="stamps" role="group" aria-label="Preview event stamps">
              {(layout === "web" ? desktopStamps : stamps).map((stamp) => (
                <Stamp key={stamp.title} {...stamp} />
              ))}
            </div>
            <header className="brand">
              <h1>Lobby</h1>
              <p>
                Your local scene, all in one place.
                <span className="web-login-description">
                  {" "}
                  Find sessions, run brackets, collect stamps.
                </span>
              </p>
            </header>
          </div>
          <div className="login-fields" data-pending={busy}>
            <span className="visually-hidden" role="status">
              {pending === "google" ? "Opening Google" : pending === mode ? "Please wait" : ""}
            </span>
            <header className="web-login-heading">
              <h2>{title}</h2>
              <p>
                {mode === "login"
                  ? "Welcome back to your scene."
                  : mode === "signup"
                    ? "Join your local scene."
                    : mode === "reset"
                      ? "Enter your account email."
                      : "Choose a new password."}
              </p>
            </header>
            {layout === "mobile" && mode !== "login" && <h2 className="auth-title">{title}</h2>}
            <form
              key={mode}
              method="post"
              className="login-form"
              onSubmit={submit}
              onChange={(event) => setCanSubmit(event.currentTarget.matches(":valid"))}
              aria-busy={busy}
            >
              {mode !== "update" && (
                <label>
                  Email
                  <input
                    disabled={busy}
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                  />
                </label>
              )}
              {mode !== "reset" && (
                <label>
                  {mode === "login" ? "Password" : "Password (at least 8 characters)"}
                  <input
                    disabled={busy}
                    name="password"
                    type="password"
                    placeholder="••••••••••"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    minLength={mode === "login" ? undefined : 8}
                    required
                  />
                </label>
              )}
              {mode === "login" && (
                <button
                  className="text-button forgot"
                  type="button"
                  disabled={busy}
                  onClick={() => switchMode("reset")}
                >
                  Forgot password?
                </button>
              )}
              <button className="primary" type="submit" disabled={busy || !canSubmit}>
                {pending === mode
                  ? {
                      login: "Signing in…",
                      signup: "Creating account…",
                      reset: "Sending link…",
                      update: "Saving password…",
                    }[mode]
                  : title}
              </button>
              {(mode === "signup" || mode === "login") && (
                <>
                  <div className="divider" aria-hidden="true">
                    or
                  </div>
                  <button
                    className="secondary"
                    type="button"
                    disabled={busy}
                    onClick={() => void authenticate("google")}
                  >
                    {pending === "google" ? "Opening Google…" : "Continue with Google"}
                  </button>
                </>
              )}
              {message && (
                <p className="status" role="status">
                  {message}
                </p>
              )}
            </form>
            <div className="signup">
              {mode === "login" ? (
                <>
                  New here?{" "}
                  <button
                    className="text-button"
                    type="button"
                    disabled={busy}
                    onClick={() => switchMode("signup")}
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <button
                  className="text-button"
                  type="button"
                  disabled={busy}
                  onClick={() => (mode === "update" ? void authenticate("logout") : switchMode("login"))}
                >
                  Back to log in
                </button>
              )}
            </div>
            {mode !== "update" && (
              <button
                className="secondary"
                type="button"
                disabled={busy}
                onClick={() => {
                  history.replaceState(null, "", location.pathname);
                  setDemo(true);
                }}
              >
                Explore demo
              </button>
            )}
          </div>
        </main>
      )}
    </div>
  );
}
