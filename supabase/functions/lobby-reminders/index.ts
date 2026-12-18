import { remind } from "../_shared/remind.ts";

Deno.serve(async (req) => {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key || req.headers.get("authorization") !== "Bearer " + key)
    return new Response("Forbidden", { status: 403 });
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const url = Deno.env.get("SUPABASE_URL") + "/rest/v1/lobby_state?id=eq.1";
  const headers = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url + "&select=revision,data", { headers });
    if (!res.ok) break;
    const [row] = await res.json();
    if (!row) break;
    const count = row.revision ? remind(row.data) : 0;
    if (!count) return Response.json({ count });
    const saved = await fetch(url + "&revision=eq." + row.revision + "&select=revision", {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify({
        revision: row.revision + 1,
        data: row.data,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!saved.ok) break;
    if ((await saved.json()).length) return Response.json({ count });
  }
  return new Response("Retry later", { status: 503 });
});
