import { serverCodes } from "../../server-codes";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { applyAction, emptyState, settle, visibleState } from "../../live-state";
import type { LiveState, LiveAction } from "../../live-types";

export const dynamic = "force-dynamic";
function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
async function handle(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return reply({ error: "Supabase server settings are missing." }, 503);
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply({ error: "Sign in first." }, 401);
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const {
    data: { user },
    error,
  } = await db.auth.getUser(token);
  if (error || !user) return reply({ error: "Session expired. Please sign in again." }, 401);
  let action: LiveAction | undefined;
  if (req.method === "POST") {
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return reply({ error: "Expected JSON." }, 415);
    const raw = await req.text();
    if (raw.length > 32768) return reply({ error: "Request is too large." }, 413);
    try {
      action = z
        .object({ type: z.string().max(60) })
        .passthrough()
        .parse(JSON.parse(raw));
    } catch {
      return reply({ error: "Invalid request." }, 400);
    }
  }
  // Reapply commands against fresh data if another player claimed the last slot.
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data: row, error: readError } = await db
      .from("lobby_state")
      .select("revision,data")
      .eq("id", 1)
      .single();
    if (readError || !row)
      return reply(
        { error: "Unable to load Lobby. Check supabase/setup.sql and server configuration." },
        503,
      );
    const state: LiveState = row.revision === 0 ? emptyState() : row.data;
    const scheduled = settle(state);
    let result: unknown;
    if (action) {
      try {
        result = applyAction(state, user.id, action, serverCodes);
      } catch (e) {
        const message =
          e instanceof z.ZodError
            ? "Check the form fields and try again."
            : e instanceof Error && e.constructor === Error
              ? e.message
              : "Invalid action.";
        return reply({ error: message }, 400);
      }
    }
    const write = scheduled || Boolean(action && action.type !== "comp:qr");
    if (write) {
      const { data: saved, error: writeError } = await db
        .from("lobby_state")
        .update({ revision: row.revision + 1, data: state, updated_at: new Date().toISOString() })
        .eq("id", 1)
        .eq("revision", row.revision)
        .select("revision")
        .maybeSingle();
      if (writeError) return reply({ error: "Changes could not be saved. Retry shortly." }, 503);
      if (!saved) continue;
    }
    if (!action && !write && req.headers.get("x-lobby-revision") === String(row.revision))
      return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
    return reply({
      revision: row.revision + Number(write),
      state: visibleState(state, user.id),
      result,
    });
  }
  return reply({ error: "Another player updated Lobby. Please try again." }, 409);
}
async function route(request: Request) {
  try {
    return await handle(request);
  } catch {
    return reply({ error: "Lobby is temporarily unavailable." }, 503);
  }
}
export { route as GET, route as POST };
