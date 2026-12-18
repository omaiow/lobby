import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

export function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || typeof window === "undefined") return null;
  return (client ??= createClient(url, key, {
    auth: {
      flowType: "pkce",
      // The callback is handled explicitly so expired links get actionable errors.
      detectSessionInUrl: false,
      persistSession: true,
      autoRefreshToken: true,
    },
  }));
}

// React Strict Mode may mount twice. The code is single-use.
let callback: Promise<void> | undefined;
export function finishAuthRedirect(supabase: SupabaseClient) {
  if (callback) return callback;
  const url = new URL(window.location.href);
  const params = url.searchParams;
  const code = params.get("code");
  const failed = params.has("error") || new URLSearchParams(url.hash.slice(1)).has("error");
  if (!code && !failed) return;
  const recovery = params.get("recovery") === "1";
  for (const name of ["code", "error", "error_code", "error_description", "recovery"])
    params.delete(name);
  url.hash = "";
  window.history.replaceState(window.history.state, "", url);
  callback = (async () => {
    if (failed || !code) throw new Error("Sign-in was cancelled or the link expired. Please try again.");
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw new Error("Open the link in the browser you started from or request a new one.");
    if (recovery) window.history.replaceState(window.history.state, "", "/?recovery=1");
  })();
  return callback;
}
