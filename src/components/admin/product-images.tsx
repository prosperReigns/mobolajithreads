"use client";
import { useState } from "react";
type ImageItem = { id: string; url: string; altText: string | null; isPrimary: boolean };
export function ProductImages({ productId, images, onSaved }: { productId: string; images: ImageItem[]; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/catalog/products/${productId}/images`, { method: "POST", body: new FormData(form) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      form.reset(); setMessage("Image uploaded to Cloudinary."); onSaved();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Image upload failed."); } finally { setBusy(false); }
  }
  async function updateImage(image: ImageItem, action: "primary" | "delete") {
    if (action === "delete" && !window.confirm("Delete this product image?")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/catalog/images/${image.id}`, action === "primary"
        ? { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isPrimary: true }) }
        : { method: "DELETE" });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      setMessage(action === "primary" ? "Primary image updated." : "Image deleted."); onSaved();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Image action failed."); } finally { setBusy(false); }
  }
  return <section className="mt-5 border-t border-[#eee9df] pt-4">
    <h4 className="text-sm font-semibold">Product images ({images.length}/20)</h4>
    {images.length > 0 && <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{images.map(image => <div key={image.id} className="border border-[#e7e2d8] p-2">
      <img src={image.url} alt={image.altText ?? "Product image"} className="aspect-[3/4] w-full object-cover" />
      <p className="mt-2 truncate text-xs">{image.altText || "No alt text"}</p>
      <p className="text-[10px] uppercase tracking-wider text-[#a77a43]">{image.isPrimary ? "Primary image" : "Gallery image"}</p>
      <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="text-xs underline" disabled={busy || image.isPrimary} onClick={() => void updateImage(image, "primary")}>Make primary</button><button type="button" className="text-xs text-red-700 underline" disabled={busy} onClick={() => void updateImage(image, "delete")}>Delete</button></div>
    </div>)}</div>}
    {images.length < 20 && <form onSubmit={upload} className="mt-4 grid gap-3 border border-dashed border-[#d8d0c3] p-3 md:grid-cols-[1.5fr_1fr_auto]">
      <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" required className="min-w-0 text-xs" />
      <input name="altText" maxLength={180} placeholder="Image description (alt text)" className="min-w-0 border border-[#d8d0c3] px-3 py-2 text-xs" />
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isPrimary" value="true" /> Set as primary</label>
      <button className="button md:col-span-3" disabled={busy}>{busy ? "Uploading…" : "Upload image to Cloudinary"}</button>
    </form>}
    <p className="mt-2 text-xs text-[#77736b]">JPG, PNG, WebP or AVIF · Maximum 8 MB per image.</p>
    {message && <p role="status" className="mt-2 text-xs text-[#77736b]">{message}</p>}
  </section>;
}
