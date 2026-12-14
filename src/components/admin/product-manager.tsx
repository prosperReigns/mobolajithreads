"use client";
import { useState } from "react";
import { ProductImages } from "@/components/admin/product-images";
type Category = { id: string; name: string; slug: string; isActive: boolean; sortOrder: number };
type Variant = { id: string; sku: string; size: string | null; colour: string | null; priceOverride: string | null; stockQuantity: number; isActive: boolean };
type Product = { id: string; name: string; slug: string; description: string | null; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; basePrice: string; compareAtPrice: string | null; isFeatured: boolean; category: { name: string }; variants: Variant[]; images: { id: string; url: string; altText: string | null; isPrimary: boolean }[] };
type Props = { initialCategories: Category[]; initialProducts: Product[] };
const field = "w-full border border-[#d8d0c3] bg-[#fffefa] px-3 py-3 text-sm outline-none focus:border-[#a77a43]";
function slugify(value: string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function StockEditor({ variant, onSaved }: { variant: Variant; onSaved: () => void }) {
  const [action, setAction] = useState<"INCREASE" | "DECREASE" | "SET">("INCREASE");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/catalog/variants/${variant.id}/stock`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, quantity: Number(quantity), reason }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      setMessage(`Stock updated: ${data.result.stockBefore} → ${data.result.stockAfter}`); setReason(""); onSaved();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Stock update failed."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-3 grid gap-2 border-t border-[#eee9df] pt-3 md:grid-cols-[1fr_90px_1.5fr_auto]">
    <select className="border border-[#d8d0c3] bg-white px-2 py-2 text-xs" value={action} onChange={e => setAction(e.target.value as typeof action)}><option value="INCREASE">Add stock</option><option value="DECREASE">Remove stock</option><option value="SET">Set stock to</option></select>
    <input className="min-w-0 border border-[#d8d0c3] px-2 py-2 text-xs" type="number" min="0" max="1000000" required value={quantity} onChange={e => setQuantity(e.target.value)} />
    <input className="min-w-0 border border-[#d8d0c3] px-2 py-2 text-xs" placeholder="Reason for adjustment" minLength={3} required value={reason} onChange={e => setReason(e.target.value)} />
    <button className="button" disabled={busy}>{busy ? "Saving…" : "Update"}</button>
    {message && <p className="text-xs text-[#77736b] md:col-span-4" role="status">{message}</p>}
  </form>;
}
function VariantEditor({ product, variant, onSaved }: { product: Product; variant?: Variant; onSaved: () => void }) {
  const [sku, setSku] = useState(variant?.sku ?? "");
  const [size, setSize] = useState(variant?.size ?? "");
  const [colour, setColour] = useState(variant?.colour ?? "");
  const [price, setPrice] = useState(variant?.priceOverride ?? "");
  const [stock, setStock] = useState("0");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const payload = { sku, size: size || null, colour: colour || null, priceOverride: price ? Number(price) : null, ...(!variant ? { productId: product.id, stockQuantity: Number(stock) } : {}) };
    try {
      const response = await fetch(variant ? `/api/catalog/variants/${variant.id}` : "/api/catalog/variants", { method: variant ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      setMessage(variant ? "Variant updated." : "Variant added."); onSaved();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Variant could not be saved."); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="mt-3 grid gap-2 border-t border-[#eee9df] pt-3 md:grid-cols-5">
    <input className={field} placeholder="SKU" minLength={2} required value={sku} onChange={e => setSku(e.target.value)} />
    <input className={field} placeholder="Size (e.g. XL)" value={size} onChange={e => setSize(e.target.value)} />
    <input className={field} placeholder="Colour" value={colour} onChange={e => setColour(e.target.value)} />
    <input className={field} type="number" min="0.01" step="0.01" placeholder="Price override (optional)" value={price} onChange={e => setPrice(e.target.value)} />
    {!variant && <input className={field} type="number" min="0" step="1" placeholder="Opening stock" value={stock} onChange={e => setStock(e.target.value)} />}
    <button className="button md:col-span-5" disabled={busy}>{busy ? "Saving…" : variant ? "Save variant changes" : "Add variant"}</button>
    {message && <p className="text-xs text-[#77736b] md:col-span-5" role="status">{message}</p>}
  </form>;
}
export function ProductManager({ initialCategories, initialProducts }: Props) {
  const [categories, setCategories] = useState(initialCategories);
  const [products, setProducts] = useState(initialProducts);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState(initialCategories.find(c => c.isActive)?.id ?? "");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [sku, setSku] = useState("");
  const [size, setSize] = useState("");
  const [colour, setColour] = useState("");
  const [stock, setStock] = useState("0");
  async function refresh() {
    const [categoryResponse, productResponse] = await Promise.all([fetch("/api/catalog/categories?admin=true"), fetch("/api/catalog/products?admin=true")]);
    const categoryData = await categoryResponse.json(), productData = await productResponse.json();
    if (!categoryResponse.ok || !productResponse.ok) throw new Error("Catalogue refresh failed.");
    setCategories(categoryData.categories);
    setProducts(productData.products.map((p: Product) => ({ ...p, basePrice: String(p.basePrice), compareAtPrice: p.compareAtPrice == null ? null : String(p.compareAtPrice), variants: p.variants.map(v => ({ ...v, priceOverride: v.priceOverride == null ? null : String(v.priceOverride) })) })));
  }
  async function createCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { const response = await fetch("/api/catalog/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: categoryName, slug: categorySlug }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setCategoryName(""); setCategorySlug(""); await refresh(); setMessage("Category created."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not create category."); } finally { setBusy(false); }
  }
  async function updateCategory(category: Category, patch: Partial<Category>) {
    setBusy(true); setMessage("");
    try { const response = await fetch(`/api/catalog/categories/${category.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); await refresh(); setMessage("Category updated."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Category could not be updated."); } finally { setBusy(false); }
  }
  async function createProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { const response = await fetch("/api/catalog/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, slug, categoryId, basePrice: Number(price), description, status: "DRAFT", variants: [{ sku, size: size || null, colour: colour || null, stockQuantity: Number(stock) }] }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setName(""); setSlug(""); setPrice(""); setDescription(""); setSku(""); setSize(""); setColour(""); setStock("0"); await refresh(); setMessage("Product saved as a draft."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not create product."); } finally { setBusy(false); }
  }
  async function updateProduct(product: Product, patch: Record<string, unknown>) {
    setBusy(true); setMessage("");
    try { const response = await fetch(`/api/catalog/products/${product.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); await refresh(); setMessage("Product updated."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Product could not be updated."); } finally { setBusy(false); }
  }
  const activeCategories = categories.filter(c => c.isActive);
  return <div className="space-y-10">
    {message && <p role="status" className="border border-[#d8d0c3] bg-[#fffefa] p-3 text-sm">{message}</p>}
    <section className="border border-[#e7e2d8] bg-[#fffefa] p-6">
      <h2 className="font-serif text-2xl">Manage product categories</h2>
      <form onSubmit={createCategory} className="mt-5 grid gap-3 md:grid-cols-3">
        <input className={field} placeholder="Category name" required value={categoryName} onChange={e => { setCategoryName(e.target.value); setCategorySlug(slugify(e.target.value)); }} />
        <input className={field} placeholder="url-slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={categorySlug} onChange={e => setCategorySlug(e.target.value)} />
        <button className="button" disabled={busy}>Create category</button>
      </form>
      <div className="mt-5 space-y-2">{categories.map(category => <div key={category.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eee9df] py-3">
        <div><strong>{category.name}</strong><p className="text-xs text-[#77736b]">{category.slug} · {category.isActive ? "Visible in shop" : "Hidden from shop"}</p></div>
        <div className="flex gap-2"><button type="button" className="button button-outline" disabled={busy} onClick={() => { const next = window.prompt("New category name", category.name); if (next?.trim()) void updateCategory(category, { name: next.trim(), slug: slugify(next) }); }}>Rename</button><button type="button" className="button button-outline" disabled={busy} onClick={() => void updateCategory(category, { isActive: !category.isActive })}>{category.isActive ? "Deactivate" : "Activate"}</button></div>
      </div>)}</div>
    </section>
    <section className="border border-[#e7e2d8] bg-[#fffefa] p-6"><h2 className="font-serif text-2xl">Create ready-to-wear product</h2><form onSubmit={createProduct} className="mt-5 grid gap-4 md:grid-cols-2">
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Product name<input className={field} required value={name} onChange={e => { setName(e.target.value); setSlug(slugify(e.target.value)); }} /></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">URL slug<input className={field} required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e => setSlug(e.target.value)} /></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Category<select className={field} required value={categoryId} onChange={e => setCategoryId(e.target.value)}><option value="">Select category</option>{activeCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Base price (NGN)<input className={field} type="number" min="1" step="1" required value={price} onChange={e => setPrice(e.target.value)} /></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b] md:col-span-2">Description<textarea className={field} rows={4} value={description} onChange={e => setDescription(e.target.value)} /></label>
      <p className="text-xs uppercase tracking-wider text-[#77736b] md:col-span-2">Initial variant</p>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">SKU<input className={field} required value={sku} onChange={e => setSku(e.target.value)} /></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Size<input className={field} value={size} onChange={e => setSize(e.target.value)} /></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Colour<input className={field} value={colour} onChange={e => setColour(e.target.value)} /></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Opening stock<input className={field} type="number" min="0" step="1" required value={stock} onChange={e => setStock(e.target.value)} /></label>
      <div className="md:col-span-2"><button className="button" disabled={busy || !activeCategories.length}>{busy ? "Saving…" : "Save product draft"}</button></div>
    </form>{!activeCategories.length && <p className="mt-4 text-sm text-[#77736b]">Create or activate a category before adding products.</p>}</section>
    <section><h2 className="mb-4 font-serif text-2xl">Catalogue products</h2>{products.length ? <div className="space-y-5">{products.map(product => <article key={product.id} className="border border-[#e7e2d8] bg-[#fffefa] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-wider text-[#a77a43]">{product.category.name} · {product.status}</p><h3 className="mt-1 font-serif text-2xl">{product.name}</h3><p className="text-xs text-[#77736b]">{product.slug} · ₦{Number(product.basePrice).toLocaleString("en-NG")}</p></div><div className="flex flex-wrap gap-2">{product.status !== "PUBLISHED" && <button className="button" disabled={busy} onClick={() => void updateProduct(product, { status: "PUBLISHED" })}>Publish</button>}{product.status !== "ARCHIVED" && <button className="button button-outline" disabled={busy} onClick={() => void updateProduct(product, { status: "ARCHIVED" })}>Archive</button>}{product.status === "ARCHIVED" && <button className="button button-outline" disabled={busy} onClick={() => void updateProduct(product, { status: "DRAFT" })}>Restore as draft</button>}</div></div>
      <details className="mt-4 border-t border-[#eee9df] pt-4"><summary className="cursor-pointer text-sm font-semibold">Edit product details</summary><form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); void updateProduct(product, { name: String(form.get("name")), slug: String(form.get("slug")), categoryId: String(form.get("categoryId")), description: String(form.get("description")), basePrice: Number(form.get("basePrice")), compareAtPrice: form.get("compareAtPrice") ? Number(form.get("compareAtPrice")) : null, isFeatured: form.get("isFeatured") === "on" }); }}>
        <input className={field} name="name" aria-label="Product name" defaultValue={product.name} required minLength={2} />
        <input className={field} name="slug" aria-label="Product URL slug" defaultValue={product.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
        <select className={field} name="categoryId" aria-label="Product category" defaultValue={categories.find(c => c.name === product.category.name)?.id ?? ""}>{activeCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <input className={field} name="basePrice" aria-label="Base price" type="number" min="1" step="0.01" defaultValue={product.basePrice} required />
        <input className={field} name="compareAtPrice" aria-label="Compare-at price" type="number" min="0.01" step="0.01" defaultValue={product.compareAtPrice ?? ""} placeholder="Previous price (optional)" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFeatured" defaultChecked={product.isFeatured} /> Featured product</label>
        <textarea className={field + " md:col-span-2"} name="description" aria-label="Description" rows={4} defaultValue={product.description ?? ""} />
        <button className="button md:col-span-2" disabled={busy}>Save product details</button>
      </form></details>
      <ProductImages productId={product.id} images={product.images} onSaved={() => void refresh()} />
      <div className="mt-5 space-y-4">{product.variants.map(variant => <div key={variant.id} className="border border-[#eee9df] p-3"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{[variant.size, variant.colour].filter(Boolean).join(" · ") || "Standard"} <span className="font-normal text-[#77736b]">({variant.sku})</span> · {variant.isActive ? "Active" : "Inactive"}</strong><span>{variant.stockQuantity} units in stock</span></div><details className="mt-2"><summary className="cursor-pointer text-xs">Edit variant</summary><VariantEditor product={product} variant={variant} onSaved={() => void refresh()} /></details><div className="flex justify-end"><button className="text-xs underline" disabled={busy} onClick={() => void (async () => { setBusy(true); try { const response = await fetch(`/api/catalog/variants/${variant.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !variant.isActive }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); await refresh(); setMessage("Variant status updated."); } catch (error) { setMessage(error instanceof Error ? error.message : "Variant status update failed."); } finally { setBusy(false); } })()}>{variant.isActive ? "Deactivate variant" : "Activate variant"}</button></div><StockEditor variant={variant} onSaved={() => void refresh()} /></div>)}</div>
      <details className="mt-4 border-t border-[#eee9df] pt-4"><summary className="cursor-pointer text-sm font-semibold">Add another size / colour variant</summary><VariantEditor product={product} onSaved={() => void refresh()} /></details>
    </article>)}</div> : <p className="product-empty">No products have been added yet.</p>}</section>
  </div>;
}
