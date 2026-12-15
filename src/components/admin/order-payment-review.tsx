"use client";
import { useState } from "react";
export function OrderPaymentReview({paymentId}:{paymentId:string}){
 const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 async function review(decision:"CONFIRM"|"REJECT"){setBusy(true);setMessage("");try{const response=await fetch(`/api/admin/orders/payments/${paymentId}/verify`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({decision})});const data=await response.json();if(!response.ok)throw new Error(data.error??"Could not review transfer.");setMessage(decision==="CONFIRM"?"Transfer confirmed.":"Transfer rejected.");window.location.reload();}catch(error){setMessage(error instanceof Error?error.message:"Could not review transfer.");}finally{setBusy(false);}}
 return <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>review("CONFIRM")} className="button text-xs disabled:opacity-50">Confirm transfer</button><button type="button" disabled={busy} onClick={()=>review("REJECT")} className="border border-[#d8d0c3] px-3 py-2 text-xs disabled:opacity-50">Reject transfer</button>{message&&<p className="w-full text-xs" role="status">{message}</p>}</div>;
}
