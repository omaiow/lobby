export const minStampPixels = 512;
export const maxImageBytes = 5 * 1024 * 1024;
export const acceptedImageTypes = ["image/jpeg", "image/png"];
export const imageRequirements = "Use a JPG or PNG up to 5 MB.";

export function acceptsImage(file: Pick<File, "type" | "size">) {
  return acceptedImageTypes.includes(file.type) && file.size > 0 && file.size <= maxImageBytes;
}

export function validImage(url: string) {
  if (
    typeof window !== "undefined" &&
    (url.startsWith("blob:" + window.location.origin + "/") || url.startsWith("/lobby/avatars/"))
  )
    return true;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const prefix = base + "/storage/v1/object/public/lobby-media/";
  return Boolean(
    base &&
    url.startsWith(prefix) &&
    /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png)$/.test(url.slice(prefix.length)),
  );
}
