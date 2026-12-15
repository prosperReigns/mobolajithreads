"use client";
import { useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
type Variant={id:string;sku:string;size:string|null;colour:string|null;price:number;stockQuantity:number};
export function AddToCart({product,variants}:{product:{id:string;name:string;slug:string;imageUrl:string|null};variants:Variant[]}){
 const {addItem}=useCart();const [variantId,setVariantId]=useState(variants.find(v=>v.stockQuantity>0)?.id??"");const [quantity,setQuantity]=useState("1");const [message,setMessage]=useState("");
 const selected=variants.find(v=>v.id===variantId),available=variants.filter(v=>v.stockQuantity>0);
 const label=(v:Variant)=>[v.size,v.colour].filter(Boolean).join(" · ")||"Standard";
 function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(!selected||selected.stockQuantity<1){setMessage("This option is currently unavailable. Please choose another.");return;}const accepted=addItem({productId:product.id,variantId:selected.id,slug:product.slug,name:product.name,sku:selected.sku,size:selected.size,colour:selected.colour,unitPrice:selected.price,stockQuantity:selected.stockQuantity,imageUrl:product.imageUrl},Number(quantity));setMessage(accepted?"Added to your shopping bag.":"The quantity exceeds the available stock in your bag.");}
 if(!available.length)return <div className="mt-6 border border-[#e7e2d8] bg-[#fffefa] p-4"><p className="text-sm font-medium">Currently out of stock</p><p className="mt-1 text-sm text-[#77736b]">This piece is not available to order right now. Contact us to enquire about a restock or a bespoke alternative.</p></div>;
 return <form onSubmit={submit} className="mt-7 space-y-4">
  <label className="block text-xs uppercase tracking-wider text-[#77736b]">Choose size and colour<select className="mt-2 w-full border border-[#d8d0c3] bg-[#fffefa] px-3 py-3 text-sm" value={variantId} onChange={event=>{setVariantId(event.target.value);setQuantity("1");setMessage("");}}>{variants.map(variant=><option key={variant.id} value={variant.id} disabled={variant.stockQuantity<1}>{label(variant)} — {variant.stockQuantity>0?"In stock":"Out of stock"}{variant.price!==selected?.price?" · ₦"+variant.price.toLocaleString("en-NG"):""}</option>)}</select></label>
  {selected&&<><div className="flex items-center justify-between gap-3"><p className="text-lg font-semibold">₦{selected.price.toLocaleString("en-NG")}</p><p className="text-xs text-[#77736b]">{selected.stockQuantity} available</p></div><label className="block text-xs uppercase tracking-wider text-[#77736b]">Quantity<input className="mt-2 w-28 border border-[#d8d0c3] bg-[#fffefa] px-3 py-3 text-sm" type="number" min="1" max={selected.stockQuantity} value={quantity} onChange={event=>setQuantity(event.target.value)} required/></label></>}
  <button className="button w-full" type="submit" disabled={!selected||Number(quantity)<1||Number(quantity)>selected.stockQuantity}>Add to shopping bag</button>
  {message&&<p className="text-sm text-[#77736b]" role="status">{message}</p>}
 </form>;
}
