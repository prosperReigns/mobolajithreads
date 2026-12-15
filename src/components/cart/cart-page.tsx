"use client";
import Link from "next/link";
import { useCallback,useEffect,useRef,useState } from "react";
import { useCart,type CartItem } from "@/components/cart/cart-provider";
const money=(value:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);
type Validation={items:CartItem[];unavailable:{variantId:string;reason:string}[];adjusted:{variantId:string;requested:number;available:number;quantity:number}[]};
export function CartPageContent(){
 const {items,ready,subtotal,updateQuantity,removeItem,replaceItems}=useCart();
 const [validation,setValidation]=useState<"waiting"|"checking"|"done"|"failed">("waiting");
 const [notice,setNotice]=useState("");const [error,setError]=useState("");
 const started=useRef(false);
 const validate=useCallback(async()=>{
  if(!items.length){setValidation("done");return;}
  setValidation("checking");setError("");setNotice("");
  try{
   const response=await fetch("/api/cart/validate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:items.map(item=>({variantId:item.variantId,quantity:item.quantity}))})});
   const data=await response.json() as Validation & {error?:string};if(!response.ok)throw new Error(data.error??"Could not verify your shopping bag.");
   const oldById=new Map(items.map(item=>[item.variantId,item]));
   const priceChanged=data.items.some(item=>oldById.get(item.variantId)?.unitPrice!==item.unitPrice);
   replaceItems(data.items);setValidation("done");
   const messages=[] as string[];
   if(data.unavailable.length)messages.push(data.unavailable.length+" item option(s) are no longer available and were removed.");
   if(data.adjusted.length)messages.push(data.adjusted.length+" quantity(ies) were reduced to match current stock.");
   if(priceChanged)messages.push("Some prices have changed. Your bag now shows the current catalogue prices.");
   setNotice(messages.join(" "));
  }catch(e){setValidation("failed");setError(e instanceof Error?e.message:"Could not verify your shopping bag.");}
 },[items,replaceItems]);
 useEffect(()=>{if(!ready||started.current)return;started.current=true;void validate();},[ready,validate]);
 if(!ready||validation==="waiting"||validation==="checking")return <section className="content-section container"><p className="product-empty">Checking current prices and availability…</p></section>;
 if(!items.length)return <section className="content-section container">{notice&&<p role="status" className="mb-5 border border-[#d8d0c3] bg-[#fffefa] p-4 text-sm">{notice}</p>}<div className="product-empty"><h2 className="font-serif text-3xl font-normal text-[#24231f]">Your bag is waiting for something special.</h2><p>Browse the collection and add a piece you love.</p><Link className="button mt-5" href="/shop">Continue shopping</Link></div></section>;
 return <section className="content-section container">
  {notice&&<p role="status" className="mb-5 border border-[#d8d0c3] bg-[#fffefa] p-4 text-sm">{notice}</p>}
  {validation==="failed"&&<div role="alert" className="mb-5 border border-red-200 bg-[#fffefa] p-4 text-sm"><p>{error} Your displayed prices and quantities may be out of date.</p><button className="mt-2 underline" onClick={()=>void validate()}>Retry verification</button></div>}
  <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
   <div className="space-y-4">{items.map(item=><article key={item.variantId} className="grid grid-cols-[100px_1fr] gap-4 border-b border-[#e7e2d8] pb-5 sm:grid-cols-[140px_1fr]">
    <Link href={"/product/"+item.slug} className="aspect-[3/4] overflow-hidden bg-[#eae4d9]">{item.imageUrl?<img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover"/>:<div className="grid h-full place-items-center font-serif text-2xl text-[#a77a43]">MT</div>}</Link>
    <div><p className="text-xs uppercase tracking-wider text-[#a77a43]">{[item.size,item.colour].filter(Boolean).join(" · ")||"Standard"}</p><h2 className="mt-1 font-serif text-2xl"><Link href={"/product/"+item.slug}>{item.name}</Link></h2><p className="mt-1 text-xs text-[#77736b]">SKU: {item.sku}</p><p className="mt-3 font-semibold">{money(item.unitPrice)}</p>
     <div className="mt-4 flex flex-wrap items-center gap-3"><label className="text-xs text-[#77736b]">Quantity<select aria-label={"Quantity for "+item.name} className="ml-2 border border-[#d8d0c3] bg-[#fffefa] px-2 py-1" value={item.quantity} onChange={event=>updateQuantity(item.variantId,Number(event.target.value))}>{Array.from({length:item.stockQuantity},(_,index)=>index+1).map(value=><option key={value} value={value}>{value}</option>)}</select></label><span className="text-xs text-[#77736b]">{item.stockQuantity} available</span><button className="text-xs underline" onClick={()=>removeItem(item.variantId)}>Remove</button></div>
     <p className="mt-3 text-sm text-[#77736b]">Line total: {money(item.unitPrice*item.quantity)}</p>
    </div>
   </article>)}</div>
   <aside className="h-fit border border-[#e7e2d8] bg-[#fffefa] p-6"><h2 className="font-serif text-2xl">Order summary</h2><div className="mt-5 flex justify-between border-b border-[#e7e2d8] pb-4 text-sm"><span>Subtotal</span><strong>{money(subtotal)}</strong></div><p className="mt-4 text-xs text-[#77736b]">Delivery charges are calculated during checkout. Stock and final prices are checked again when your order is placed.</p><p className="mt-5 flex justify-between text-lg"><strong>Estimated total</strong><strong>{money(subtotal)}</strong></p><Link aria-disabled={validation!=="done"} className={validation!=="done"?"pointer-events-none button mt-6 w-full opacity-50":"button mt-6 w-full"} href="/checkout">Proceed to checkout</Link><Link className="mt-4 block text-center text-xs underline" href="/shop">Continue shopping</Link><button className="mt-4 w-full text-xs underline" onClick={()=>void validate()}>Refresh prices and stock</button></aside>
  </div>
 </section>;
}
