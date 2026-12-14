"use client";
import { useEffect, useState } from "react";
type Category = { id: string; name: string; slug: string };
type Product = { id: string; name: string; slug: string; status: string; basePrice: string | number; category: { name: string }; variants: { sku: string; size: string | null; colour: string | null; stockQuantity: number }[] };
export function ProductManager() {
  const [categories,setCategories] = useState<Category[]>([]);
  const [products,setProducts] = useState<Product[]>([]);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [categoryName,setCategoryName] = useState("");
  const [categorySlug,setCategorySlug] = useState("");
  const [name,setName] = useState("");
  const [slug,setSlug] = useState("");
  const [categoryId,setCategoryId] = useState("");
  const [price,setPrice] = useState("");
  const [description,setDescription] = useState("");
  const [sku,setSku] = useState("");
  const [size,setSize] = useState("");
  const [colour,setColour] = useState("");
  const [stock,setStock] = useState("0");
  async function load() {
    const [categoryResponse,productResponse] = await Promise.all([fetch("/api/catalog/categories"),fetch("/api/catalog/products")]);
    const categoryData = await categoryResponse.json();
    const productData = await productResponse.json();
    if(categoryResponse.ok) { setCategories(categoryData.categories); if(!categoryId && categoryData.categories[0]) setCategoryId(categoryData.categories[0].id); }
    if(productResponse.ok) setProducts(productData.products);
  }
  useEffect(()=>{ void load(); },[]);
  async function createCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { const response=await fetch("/api/catalog/categories",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:categoryName,slug:categorySlug})}); const data=await response.json(); if(!response.ok) throw new Error(data.error); setCategoryName("");setCategorySlug("");await load();setMessage("Category created."); }
    catch(error){setMessage(error instanceof Error?error.message:"Could not create category.");} finally{setBusy(false);}
  }
  async function createProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setMessage("");
    try { const response=await fetch("/api/catalog/products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,slug,categoryId,basePrice:Number(price),description,status:"DRAFT",variants:[{sku,size:size||null,colour:colour||null,stockQuantity:Number(stock)}]})});const data=await response.json();if(!response.ok)throw new Error(data.error);setName("");setSlug("");setPrice("");setDescription("");setSku("");setSize("");setColour("");setStock("0");await load();setMessage("Product saved as a draft. Publish it after reviewing its details.");}
    catch(error){setMessage(error instanceof Error?error.message:"Could not create product.");}finally{setBusy(false);}
  }
  const field="w-full border border-[#d8d0c3] bg-[#fffefa] px-3 py-3 text-sm outline-none focus:border-[#a77a43]";
  return <div className="space-y-10">
    {message && <p role="status" className="border border-[#d8d0c3] bg-[#fffefa] p-3 text-sm">{message}</p>}
    <section className="border border-[#e7e2d8] bg-[#fffefa] p-6"><h2 className="font-serif text-2xl">Add a product category</h2><form onSubmit={createCategory} className="mt-5 grid gap-3 md:grid-cols-3"><input className={field} placeholder="Category name" required value={categoryName} onChange={e=>setCategoryName(e.target.value)}/><input className={field} placeholder="url-slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={categorySlug} onChange={e=>setCategorySlug(e.target.value)}/><button className="button" disabled={busy}>Create category</button></form></section>
    <section className="border border-[#e7e2d8] bg-[#fffefa] p-6"><h2 className="font-serif text-2xl">Create ready-to-wear product</h2><form onSubmit={createProduct} className="mt-5 grid gap-4 md:grid-cols-2">
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Product name<input className={field} required value={name} onChange={e=>{setName(e.target.value);setSlug(e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""));}}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">URL slug<input className={field} required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e=>setSlug(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Category<select className={field} required value={categoryId} onChange={e=>setCategoryId(e.target.value)}><option value="">Select category</option>{categories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Base price (NGN)<input className={field} type="number" min="1" step="1" required value={price} onChange={e=>setPrice(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Variant SKU<input className={field} required value={sku} onChange={e=>setSku(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Size<input className={field} placeholder="e.g. M, L, XL" value={size} onChange={e=>setSize(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Colour<input className={field} value={colour} onChange={e=>setColour(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Opening stock<input className={field} type="number" min="0" step="1" required value={stock} onChange={e=>setStock(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b] md:col-span-2">Description<textarea className={field} rows={4} value={description} onChange={e=>setDescription(e.target.value)}/></label>
      <div className="md:col-span-2"><button className="button" disabled={busy||!categories.length}>{busy?"Saving…":"Save product draft"}</button></div>
    </form>{!categories.length&&<p className="mt-4 text-sm text-[#77736b]">Create a category before adding products.</p>}</section>
    <section><h2 className="mb-4 font-serif text-2xl">Catalogue products</h2>{products.length?<div className="overflow-x-auto border border-[#e7e2d8]"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-[#eee9df]"><tr><th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Variants / stock</th><th className="p-3">Status</th></tr></thead><tbody>{products.map(product=><tr key={product.id} className="border-t border-[#e7e2d8]"><td className="p-3">{product.name}<small className="block text-[#77736b]">{product.slug}</small></td><td className="p-3">{product.category.name}</td><td className="p-3">₦{Number(product.basePrice).toLocaleString("en-NG")}</td><td className="p-3">{product.variants.length} / {product.variants.reduce((sum,v)=>sum+v.stockQuantity,0)}</td><td className="p-3">{product.status}</td></tr>)}</tbody></table></div>:<p className="product-empty">No products have been added yet.</p>}</section>
  </div>;
}
