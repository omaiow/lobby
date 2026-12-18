export function validImage(url: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const prefix = base + "/storage/v1/object/public/lobby-media/";
  return Boolean(
    base &&
    url.startsWith(prefix) &&
    /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png)$/.test(url.slice(prefix.length)),
  );
}
