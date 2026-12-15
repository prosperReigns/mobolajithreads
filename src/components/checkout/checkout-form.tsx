"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
type Address = { id:string; recipient:string; phone:string; state:string; lga:string; city:string; street:string; landmark:string|null; isDefault:boolean };
type Zone = { id:string; name:string; fulfilmentType:"LOCAL_DELIVERY"|"LAGOS_DELIVERY"|"NATIONWIDE_DELIVERY"; state:string|null; lgas:unknown; fee:string };
type Options = { addresses:Address[]; zones:Zone[] };
const money=(value:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);
export function CheckoutForm(){
 const {items,ready,subtotal,clearCart}=useCart();
 const [options,setOptions]=useState<Options>({addresses:[],zones:[]});
 const [fulfilment,setFulfilment]=useState<"STORE_PICKUP"|"LOCAL_DELIVERY"|"LAGOS_DELIVERY"|"NATIONWIDE_DELIVERY">("STORE_PICKUP");
 const [zoneId,setZoneId]=useState(""); const [addressId,setAddressId]=useState("");
 const [recipient,setRecipient]=useState(""); const [phone,setPhone]=useState("");
 const [state,setState]=useState("Lagos"); const [lga,setLga]=useState(""); const [city,setCity]=useState(""); const [street,setStreet]=useState(""); const [landmark,setLandmark]=useState("");
 const [preferred,setPreferred]=useState(""); const [saveAddress,setSaveAddress]=useState(true);
 const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [order,setOrder]=useState<{orderNumber:string;total:string|number;reservationExpiresAt:string}|null>(null);
 useEffect(()=>{let active=true;fetch("/api/checkout").then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error);if(active){setOptions(data);const first=data.addresses?.[0];if(first){setAddressId(first.id);setRecipient(first.recipient);setPhone(first.phone);setState(first.state);setLga(first.lga);setCity(first.city);setStreet(first.street);setLandmark(first.landmark??"");}}}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Could not load checkout options.");});return()=>{active=false}},[]);
 const zones=useMemo(()=>options.zones.filter(zone=>zone.fulfilmentType===fulfilment),[options.zones,fulfilment]);
 const selectedZone=zones.find(zone=>zone.id===zoneId);
 const deliveryFee=fulfilment==="STORE_PICKUP"?0:Number(selectedZone?.fee??0);
 function chooseAddress(id:string){setAddressId(id);const a=options.addresses.find(item=>item.id===id);if(a){setRecipient(a.recipient);setPhone(a.phone);setState(a.state);setLga(a.lga);setCity(a.city);setStreet(a.street);setLandmark(a.landmark??"");}}
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setError("");
  try{
   const response=await fetch("/api/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    items:items.map(item=>({variantId:item.variantId,quantity:item.quantity})),fulfilmentType:fulfilment,
    deliveryZoneId:fulfilment==="STORE_PICKUP"?null:zoneId,
    address:fulfilment==="STORE_PICKUP"?undefined:{recipient,phone,state,lga,city,street,landmark,saveAddress},
    preferredDeliveryAt:preferred?new Date(preferred+"T12:00:00+01:00").toISOString():null
   })});
   const data=await response.json();if(!response.ok)throw new Error(data.error??"Order could not be created.");
   clearCart();setOrder(data.order);
  }catch(e){setError(e instanceof Error?e.message:"Order could not be created.");}finally{setBusy(false);}
 }
 if(!ready)return <section className="content-section container"><p>Loading your shopping bag…</p></section>;
 if(order)return <section className="content-section container"><div className="product-empty"><p className="eyebrow">Order created</p><h2 className="font-serif text-3xl">Thank you. Your order is ready for payment.</h2><p className="mt-3">Order reference: <strong>{order.orderNumber}</strong></p><p className="mt-2">Order total: <strong>{money(Number(order.total))}</strong></p><p className="mt-2 text-sm">Your stock reservation expires at {new Date(order.reservationExpiresAt).toLocaleString("en-NG")} (West Africa Time). Payment is not yet connected, so do not treat this order as paid.</p><Link className="button mt-6" href="/account/orders">View my orders</Link></div></section>;
 if(!items.length)return <section className="content-section container"><div className="product-empty"><h2 className="font-serif text-3xl">Your shopping bag is empty.</h2><Link href="/shop" className="button mt-5">Browse the shop</Link></div></section>;
 return <section className="content-section container"><form onSubmit={submit} className="grid gap-10 lg:grid-cols-[1.4fr_0.8fr]">
  <div className="space-y-8">
   <section><h2 className="font-serif text-2xl">1. How would you like to receive your order?</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{([["STORE_PICKUP","Pick up in Ikotun"],["LOCAL_DELIVERY","Ikotun & nearby"],["LAGOS_DELIVERY","Other areas in Lagos"],["NATIONWIDE_DELIVERY","Nationwide delivery"]] as const).map(([value,label])=><label key={value} className="flex cursor-pointer items-center gap-3 border border-[#e7e2d8] bg-[#fffefa] p-4 text-sm"><input type="radio" name="fulfilment" checked={fulfilment===value} onChange={()=>{setFulfilment(value);setZoneId("");}}/>{label}</label>)}</div></section>
   {fulfilment!=="STORE_PICKUP"&&<section><h2 className="font-serif text-2xl">2. Delivery details</h2>{zones.length===0?<p className="mt-3 text-sm text-amber-800">No active delivery zones are configured for this option yet. Please contact the shop or choose pickup.</p>:<label className="mt-4 block text-sm">Delivery zone<select required className="mt-2 w-full border border-[#d8d0c3] bg-[#fffefa] p-3" value={zoneId} onChange={e=>setZoneId(e.target.value)}><option value="">Choose a delivery zone</option>{zones.map(zone=><option key={zone.id} value={zone.id}>{zone.name} — {money(Number(zone.fee))}</option>)}</select></label>}
    {options.addresses.length>0&&<label className="mt-4 block text-sm">Use a saved address<select className="mt-2 w-full border border-[#d8d0c3] bg-[#fffefa] p-3" value={addressId} onChange={e=>chooseAddress(e.target.value)}><option value="">Enter a new address</option>{options.addresses.map(a=><option key={a.id} value={a.id}>{a.recipient} · {a.street}, {a.city}</option>)}</select></label>}
    <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Recipient<input required maxLength={120} className="mt-2 w-full border border-[#d8d0c3] p-3" value={recipient} onChange={e=>setRecipient(e.target.value)}/></label><label className="text-sm">Phone number<input required maxLength={24} className="mt-2 w-full border border-[#d8d0c3] p-3" value={phone} onChange={e=>setPhone(e.target.value)}/></label><label className="text-sm">State<input required className="mt-2 w-full border border-[#d8d0c3] p-3" value={state} onChange={e=>setState(e.target.value)}/></label><label className="text-sm">LGA<input required className="mt-2 w-full border border-[#d8d0c3] p-3" value={lga} onChange={e=>setLga(e.target.value)}/></label><label className="text-sm">City / town<input required className="mt-2 w-full border border-[#d8d0c3] p-3" value={city} onChange={e=>setCity(e.target.value)}/></label><label className="text-sm">Street address<input required minLength={5} className="mt-2 w-full border border-[#d8d0c3] p-3" value={street} onChange={e=>setStreet(e.target.value)}/></label><label className="text-sm sm:col-span-2">Landmark (optional)<input className="mt-2 w-full border border-[#d8d0c3] p-3" value={landmark} onChange={e=>setLandmark(e.target.value)}/></label></div><label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={saveAddress} onChange={e=>setSaveAddress(e.target.checked)}/> Save this address to my account</label>
   </section>}
   <section><h2 className="font-serif text-2xl">{fulfilment==="STORE_PICKUP"?"2.":"3."} Preferred delivery date (optional)</h2><input type="date" min={new Date().toISOString().slice(0,10)} className="mt-3 border border-[#d8d0c3] bg-[#fffefa] p-3" value={preferred} onChange={e=>setPreferred(e.target.value)}/><p className="mt-2 text-xs text-[#77736b]">This is a request, not a guaranteed appointment. We will confirm availability.</p></section>
  </div>
  <aside className="h-fit border border-[#e7e2d8] bg-[#fffefa] p-6"><h2 className="font-serif text-2xl">Order summary</h2>{items.map(item=><div key={item.variantId} className="mt-4 flex justify-between gap-3 text-sm"><span>{item.name} × {item.quantity}</span><strong>{money(item.unitPrice*item.quantity)}</strong></div>)}<div className="mt-5 flex justify-between border-t border-[#e7e2d8] pt-4 text-sm"><span>Subtotal</span><strong>{money(subtotal)}</strong></div><div className="mt-3 flex justify-between text-sm"><span>Delivery</span><strong>{selectedZone?money(deliveryFee):fulfilment==="STORE_PICKUP"?"Free":"To be selected"}</strong></div><div className="mt-4 flex justify-between border-t border-[#e7e2d8] pt-4 text-lg"><strong>Total</strong><strong>{money(subtotal+deliveryFee)}</strong></div><p className="mt-4 text-xs text-[#77736b]">Stock is reserved for 30 minutes after order creation. Payment will be added in the next stage.</p>{error&&<p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}<button disabled={busy||(fulfilment!=="STORE_PICKUP"&&(!zoneId||zones.length===0))} className="button mt-6 w-full">{busy?"Creating order…":"Place order"}</button><Link href="/cart" className="mt-4 block text-center text-xs underline">Back to bag</Link></aside>
 </form></section>;
}
