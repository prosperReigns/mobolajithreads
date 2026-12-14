"use client";
import { useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
type Variant = { id: string; sku: string; size: string | null; colour: string | null; price: number; stockQuantity: number };
export function AddToCart({ product, variants }: { product: { id: string; name: string; slug: string; imageUrl: string | null }; variants: Variant[] }) {
  const { addItem } = useCart();
  const available = variants.filter(variant => variant.stockQuantity > 0);
  const [variantId, setVariantId] = useState(available[0]?.id ?? "");
  const [quantity, setQuantity] = useState("1");
  const [message, setMessage] = useState("");
  const selected = available.find(variant => variant.id === variantId);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) { setMessage("Choose an available size or colour."); return; }
    const accepted = addItem({
      productId: product.id, variantId: selected.id, slug: product.slug, name: product.name,
      sku: selected.sku, size: selected.size, colour: selected.colour, unitPrice: selected.price,
      stockQuantity: selected.stockQuantity, imageUrl: product.imageUrl,
    }, Number(quantity));
    setMessage(accepted ? "Added to your shopping bag." : "Your bag already contains the available stock for this option.");
  }
  if (!available.length) return <p className="mt-6 text-sm text-[#77736b]">This piece is currently out of stock. Please contact us to enquire about availability.</p>;
  return <form onSubmit={submit} className="mt-7 space-y-4">
    <label className="block text-xs uppercase tracking-wider text-[#77736b]">Size / colour
      <select className="mt-2 w-full border border-[#d8d0c3] bg-[#fffefa] px-3 py-3 text-sm" value={variantId} onChange={event => { setVariantId(event.target.value); setQuantity("1"); setMessage(""); }}>
        {available.map(variant => <option key={variant.id} value={variant.id}>{[variant.size, variant.colour].filter(Boolean).join(" · ") || "Standard"} — {variant.stockQuantity} available</option>)}
      </select>
    </label>
    <label className="block text-xs uppercase tracking-wider text-[#77736b]">Quantity
      <input className="mt-2 w-24 border border-[#d8d0c3] bg-[#fffefa] px-3 py-3 text-sm" type="number" min="1" max={selected?.stockQuantity ?? 1} value={quantity} onChange={event => setQuantity(event.target.value)} required />
    </label>
    {selected && <p className="text-lg font-semibold">₦{selected.price.toLocaleString("en-NG")}</p>}
    <button className="button w-full" type="submit">Add to shopping bag</button>
    {message && <p className="text-sm text-[#77736b]" role="status">{message}</p>}
  </form>;
}
