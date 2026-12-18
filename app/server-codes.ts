import { createHmac, timingSafeEqual } from "node:crypto";
function requireThat(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(reason);
}

function sign(sessionId: string, expires: number) {
  const secret =
    process.env.QR_SIGNING_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  requireThat(secret, "QR signing is not configured.");
  const data = `lobby:${sessionId}:${expires}`;
  return data + ":" + createHmac("sha256", secret).update(data).digest("base64url");
}

function verify(sessionId: string, token: unknown) {
  requireThat(typeof token === "string" && token.length < 256, "Invalid stamp code.");
  const expires = Number(token.split(":")[2]);
  const actual = Buffer.from(token);
  const expected = Buffer.from(sign(sessionId, expires));
  requireThat(
    actual.length === expected.length && timingSafeEqual(actual, expected),
    "This code is not for this session.",
  );
  requireThat(expires > Date.now(), "Code expired. Scan the current code.");
}

export const serverCodes = { sign, verify };
