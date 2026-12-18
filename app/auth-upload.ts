import { createContext } from "react";
import { getSupabase } from "./auth-client";

export async function uploadImage(file: File, square = false) {
  const client = getSupabase();
  if (!client) throw new Error("Connect Supabase first.");
  if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw new Error("Use a JPG or PNG up to 5 MB.");
  const bitmap = await createImageBitmap(file);
  const valid = bitmap.width === bitmap.height && bitmap.width >= 512;
  bitmap.close();
  if (square && !valid) throw new Error("Stamp art must be square and at least 512px.");
  const {
    data: { session },
  } = await client.auth.getSession();
  if (!session) throw new Error("Sign in to upload.");
  const bucket = client.storage.from("lobby-media");
  const path =
    session.user.id + "/" + crypto.randomUUID() + (file.type === "image/png" ? ".png" : ".jpg");
  const { error } = await bucket.upload(path, file, { cacheControl: "31536000" });
  if (error) throw new Error("Image upload failed. Check the file and storage configuration.");
  return bucket.getPublicUrl(path).data.publicUrl;
}

export const ImageUploader = createContext(uploadImage);
