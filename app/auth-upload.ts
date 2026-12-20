import { createContext } from "react";
import { acceptsImage, imageRequirements, minStampPixels } from "./media-url";
import { getSupabase } from "./auth-client";

export async function uploadImage(file: File, square = false) {
  const client = getSupabase();
  if (!client) throw new Error("Connect Supabase first.");
  if (!acceptsImage(file)) throw new Error(imageRequirements);
  const bitmap = await createImageBitmap(file);
  const valid = bitmap.width === bitmap.height && bitmap.width >= minStampPixels;
  bitmap.close();
  if (square && !valid) throw new Error(`Stamp art must be square and at least ${minStampPixels}px.`);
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
