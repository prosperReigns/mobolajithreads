import "server-only";
import { createHash } from "node:crypto";
type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };
function config(): CloudinaryConfig {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  if (!cloudName || !apiKey || !apiSecret) throw new Error("Cloudinary is not configured. Add its credentials to the server environment.");
  if (!/^[a-z0-9_-]+$/i.test(cloudName)) throw new Error("CLOUDINARY_CLOUD_NAME is invalid.");
  return { cloudName, apiKey, apiSecret };
}
function sign(parameters: Record<string, string>, secret: string) {
  const payload = Object.keys(parameters).sort().map(key => `${key}=${parameters[key]}`).join("&") + secret;
  return createHash("sha1").update(payload).digest("hex");
}
async function uploadImage(file: File, folder: string) {
  const settings = config();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = sign({ folder, timestamp }, settings.apiSecret);
  const body = new FormData();
  body.append("file", file, file.name);
  body.append("api_key", settings.apiKey);
  body.append("timestamp", timestamp);
  body.append("folder", folder);
  body.append("signature", signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${settings.cloudName}/image/upload`, { method: "POST", body });
  const data = await response.json().catch(() => null) as { secure_url?: string; public_id?: string; error?: { message?: string } } | null;
  if (!response.ok || !data?.secure_url || !data.public_id) throw new Error(data?.error?.message ?? "Cloudinary could not store this image.");
  return { url: data.secure_url, publicId: data.public_id };
}
export function uploadProductImage(file: File, productId: string) {
  return uploadImage(file, `mobolaji-threads/products/${productId}`);
}
export function uploadLookbookImage(file: File, entrySlug: string) {
  return uploadImage(file, `mobolaji-threads/lookbook/${entrySlug}`);
}
export function uploadTailoringReference(file: File, customerId: string) {
  return uploadImage(file, `mobolaji-threads/tailoring-references/${customerId}`);
}
export async function deleteCloudinaryImage(publicId: string) {
  const settings = config();
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = sign({ public_id: publicId, timestamp }, settings.apiSecret);
  const body = new FormData();
  body.append("public_id", publicId);
  body.append("api_key", settings.apiKey);
  body.append("timestamp", timestamp);
  body.append("signature", signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${settings.cloudName}/image/destroy`, { method: "POST", body });
  const data = await response.json().catch(() => null) as { result?: string; error?: { message?: string } } | null;
  if (!response.ok || (data?.result !== "ok" && data?.result !== "not found")) throw new Error(data?.error?.message ?? "Cloudinary could not delete this image.");
}
