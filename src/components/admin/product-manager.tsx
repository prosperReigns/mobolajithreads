"use client";
import { useCallback, useEffect, useState } from "react";
type Category={id:string;name:string;slug:string};
type Variant={id:string;sku:string;size:string|null;colour:string|null;stockQuantity:number;isActive:boolean};
type Product={id:string;name:string;slug:string;status:"DRAFT"|"PUBLISHED"|"ARCHIVED";basePrice:string|number;category:{name:string};variants:Variant[]};
function StockEditor({variant,onSaved}:{variant:Variant;onSaved:()=>void}) {
  const [action,setAction]=useState<"INCREASE"|"DECREASE"|"SET">("INCREASE");
  const [quantity,setQuantity]=useState("1");
  const [reason,setReason]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setMessage("");
    try{
      const response=await fetch(`/api/catalog/variants/${variant.id}/stock`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,quantity:Number(quantity),reason})});
      const data=await response.json();if(!response.ok)throw new Error(data.error);
      setMessage(`Stock updated: ${data.result.stockBefore} → ${data.result.stockAfter}`);setReason("");onSaved();
    }catch(error){setMessage(error instanceof Error?error.message:"Stock update failed.");}finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="mt-3 grid gap-2 border-t border-[#eee9df] pt-3 md:grid-cols-[1fr_90px_1.5fr_auto]">
    <select className="border border-[#d8d0c3] bg-white px-2 py-2 text-xs" value={action} onChange={e=>setAction(e.target.value as typeof action)}><option value="INCREASE">Add stock</option><option value="DECREASE">Remove stock</option><option value="SET">Set stock to</option></select>
    <input className="min-w-0 border border-[#d8d0c3] px-2 py-2 text-xs" type="number" min="0" max="1000000" required value={quantity} onChange={e=>setQuantity(e.target.value)}/>
    <input className="min-w-0 border border-[#d8d0c3] px-2 py-2 text-xs" placeholder="Reason for adjustment" minLength={3} required value={reason} onChange={e=>setReason(e.target.value)}/>
    <button className="button" disabled={busy}>{busy?"Saving…":"Update"}</button>
    {message&&<p className="text-xs text-[#77736b] md:col-span-4" role="status">{message}</p>}
  </form>;
}
export function ProductManager(){
  const [categories,setCategories]=useState<Category[]>([]);
  const [products,setProducts]=useState<Product[]>([]);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [categoryName,setCategoryName]=useState("");
  const [categorySlug,setCategorySlug]=useState("");
  const [name,setName]=useState("");
  const [slug,setSlug]=useState("");
  const [categoryId,setCategoryId]=useState("");
  const [price,setPrice]=useState("");
  const [description,setDescription]=useState("");
  const [sku,setSku]=useState("");
  const [size,setSize]=useState("");
  const [colour,setColour]=useState("");
  const [stock,setStock]=useState("0");
  const load=useCallback(async()=>{
    const [categoryResponse,productResponse]=await Promise.all([fetch("/api/catalog/categories"),fetch("/api/catalog/products?admin=true")]);
    const categoryData=await categoryResponse.json(),productData=await productResponse.json();
    if(categoryResponse.ok){setCategories(categoryData.categories);if(!categoryId&&categoryData.categories[0])setCategoryId(categoryData.categories[0].id);}
    if(productResponse.ok)setProducts(productData.products);
  },[categoryId]);
  useEffect(()=>{void load();},[load]);
  async function createCategory(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setMessage("");
    try{const response=await fetch("/api/catalog/categories",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:categoryName,slug:categorySlug})});const data=await response.json();if(!response.ok)throw new Error(data.error);setCategoryName("");setCategorySlug("");await load();setMessage("Category created.");}
    catch(error){setMessage(error instanceof Error?error.message:"Could not create category.");}finally{setBusy(false);}
  }
  async function createProduct(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setMessage("");
    try{const response=await fetch("/api/catalog/products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,slug,categoryId,basePrice:Number(price),description,status:"DRAFT",variants:[{sku,size:size||null,colour:colour||null,stockQuantity:Number(stock)}]})});const data=await response.json();if(!response.ok)throw new Error(data.error);setName("");setSlug("");setPrice("");setDescription("");setSku("");setSize("");setColour("");setStock("0");await load();setMessage("Product saved as a draft.");}
    catch(error){setMessage(error instanceof Error?error.message:"Could not create product.");}finally{setBusy(false);}
  }
  async function changeStatus(product:Product,status:Product["status"]){
    setBusy(true);setMessage("");
    try{const response=await fetch(`/api/catalog/products/${product.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});const data=await response.json();if(!response.ok)throw new Error(data.error);await load();setMessage(`${product.name} is now ${status.toLowerCase()}.`);}
    catch(error){setMessage(error instanceof Error?error.message:"Product status could not be changed.");}finally{setBusy(false);}
  }
  const field="w-full border border-[#d8d0c3] bg-[#fffefa] px-3 py-3 text-sm outline-none focus:border-[#a77a43]";
  return <div className="space-y-10">
    {message&&<p role="status" className="border border-[#d8d0c3] bg-[#fffefa] p-3 text-sm">{message}</p>}
    <section className="border border-[#e7e2d8] bg-[#fffefa] p-6"><h2 className="font-serif text-2xl">Add a product category</h2><form onSubmit={createCategory} className="mt-5 grid gap-3 md:grid-cols-3"><input className={field} placeholder="Category name" required value={categoryName} onChange={e=>setCategoryName(e.target.value)}/><input className={field} placeholder="url-slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={categorySlug} onChange={e=>setCategorySlug(e.target.value)}/><button className="button" disabled={busy}>Create category</button></form></section>
    <section className="border border-[#e7e2d8] bg-[#fffefa] p-6"><h2 className="font-serif text-2xl">Create ready-to-wear product</h2><form onSubmit={createProduct} className="mt-5 grid gap-4 md:grid-cols-2">
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Product name<input className={field} required value={name} onChange={e=>{setName(e.target.value);setSlug(e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""));}}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">URL slug<input className={field} required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e=>setSlug(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Category<select className={field} required value={categoryId} onChange={e=>setCategoryId(e.target.value)}><option value="">Select category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Base price (NGN)<input className={field} type="number" min="1" step="1" required value={price} onChange={e=>setPrice(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Variant SKU<input className={field} required value={sku} onChange={e=>setSku(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Size<input className={field} placeholder="e.g. M, L, XL" value={size} onChange={e=>setSize(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Colour<input className={field} value={colour} onChange={e=>setColour(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b]">Opening stock<input className={field} type="number" min="0" step="1" required value={stock} onChange={e=>setStock(e.target.value)}/></label>
      <label className="space-y-2 text-xs uppercase tracking-wider text-[#77736b] md:col-span-2">Description<textarea className={field} rows={4} value={description} onChange={e=>setDescription(e.target.value)}/></label>
      <div className="md:col-span-2"><button className="button" disabled={busy||!categories.length}>{busy?"Saving…":"Save product draft"}</button></div>
    </form>{!categories.length&&<p className="mt-4 text-sm text-[#77736b]">Create a category before adding products.</p>}</section>
    <section><h2 className="mb-4 font-serif text-2xl">Catalogue products</h2>{products.length?<div className="space-y-5">{products.map(product=><article key={product.id} className="border border-[#e7e2d8] bg-[#fffefa] p-5"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-wider text-[#a77a43]">{product.category.name} · {product.status}</p><h3 className="mt-1 font-serif text-2xl">{product.name}</h3><p className="text-xs text-[#77736b]">{product.slug} · ₦{Number(product.basePrice).toLocaleString("en-NG")}</p></div><div className="flex flex-wrap gap-2">{product.status!=="PUBLISHED"&&<button className="button" disabled={busy} onClick={()=>void changeStatus(product,"PUBLISHED")}>Publish</button>}{product.status!=="ARCHIVED"&&<button className="button button-outline" disabled={busy} onClick={()=>void changeStatus(product,"ARCHIVED")}>Archive</button>}{product.status==="ARCHIVED"&&<button className="button button-outline" disabled={busy} onClick={()=>void changeStatus(product,"DRAFT")}>Restore as draft</button>}</div></div>
      <div className="mt-5 space-y-4">{product.variants.map(variant=><div key={variant.id} className="border border-[#eee9df] p-3"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{[variant.size,variant.colour].filter(Boolean).join(" · ")||"Standard"} <span className="font-normal text-[#77736b]">({variant.sku})</span></strong><span>{variant.stockQuantity} units in stock</span></div><StockEditor variant={variant} onSaved={()=>void load()}/></div>)}</div>
    </article>)}</div>:<p className="product-empty">No products have been added yet.</p>}</section>
  </div>;
}
