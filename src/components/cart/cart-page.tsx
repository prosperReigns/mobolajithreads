"use client";
import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
export function CartPageContent() {
  const { items, ready, subtotal, updateQuantity, removeItem } = useCart();
  if (!ready) return <section className="content-section container"><p className="product-empty">Loading your shopping bag…</p></section>;
  if (!items.length) return <section className="content-section container"><div className="product-empty"><h2 className="font-serif text-3xl font-normal text-[#24231f]">Your bag is waiting for something special.</h2><p>Browse the collection and add a piece you love.</p><Link className="button mt-5" href="/shop">Continue shopping</Link></div></section>;
  return <section className="content-section container"><div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
    <div className="space-y-4">{items.map(item => <article key={item.variantId} className="grid grid-cols-[100px_1fr] gap-4 border-b border-[#e7e2d8] pb-5 sm:grid-cols-[140px_1fr]">
      <div className="aspect-[3/4] overflow-hidden bg-[#eae4d9]">{item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center font-serif text-2xl text-[#a77a43]">MT</div>}</div>
      <div><p className="text-xs uppercase tracking-wider text-[#a77a43]">{[item.size, item.colour].filter(Boolean).join(" · ") || "Standard"}</p><h2 className="mt-1 font-serif text-2xl">{item.name}</h2><p className="mt-1 text-xs text-[#77736b]">SKU: {item.sku}</p><p className="mt-3 font-semibold">{money(item.unitPrice)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3"><label className="text-xs text-[#77736b]">Qty <select aria-label={`Quantity for ${item.name}`} className="ml-2 border border-[#d8d0c3] bg-[#fffefa] px-2 py-1" value={item.quantity} onChange={event => updateQuantity(item.variantId, Number(event.target.value))}>{Array.from({ length: Math.max(1, item.stockQuantity) }, (_, index) => index + 1).map(value => <option key={value} value={value}>{value}</option>)}</select></label><button className="text-xs underline" onClick={() => removeItem(item.variantId)}>Remove</button></div>
        <p className="mt-3 text-sm text-[#77736b]">Line total: {money(item.unitPrice * item.quantity)}</p>
      </div>
    </article>)}</div>
    <aside className="h-fit border border-[#e7e2d8] bg-[#fffefa] p-6"><h2 className="font-serif text-2xl">Order summary</h2><div className="mt-5 flex justify-between border-b border-[#e7e2d8] pb-4 text-sm"><span>Subtotal</span><strong>{money(subtotal)}</strong></div><p className="mt-4 text-xs text-[#77736b]">Delivery charges are calculated during checkout. Your order and stock availability will be verified before payment.</p><p className="mt-5 flex justify-between text-lg"><strong>Estimated total</strong><strong>{money(subtotal)}</strong></p><Link className="button mt-6 w-full" href="/checkout">Proceed to checkout</Link><Link className="mt-4 block text-center text-xs underline" href="/shop">Continue shopping</Link></aside>
  </div></section>;
}
