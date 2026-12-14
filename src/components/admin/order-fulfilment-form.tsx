"use client";
import { useState } from "react";

type Props = {
  orderId: string;
  orderStatus: string;
  fulfilmentType: string;
  provider: string | null;
  trackingReference: string | null;
  estimatedAt: string | null;
  deliveryStatus: string | null;
  notes: string | null;
};

const nextStatuses: Record<string, string[]> = {
  PENDING_PAYMENT: ["CONFIRMED"],
  CONFIRMED: ["PROCESSING"],
  PROCESSING: ["READY_FOR_PICKUP", "DISPATCHED"],
  READY_FOR_PICKUP: ["COMPLETED"],
  DISPATCHED: ["COMPLETED"],
};
const deliveryStatuses = ["PENDING","PREPARING","DISPATCHED","IN_TRANSIT","DELIVERED","FAILED","RETURNED"];

export function OrderFulfilmentForm(props: Props) {
  const [status, setStatus] = useState("");
  const [provider, setProvider] = useState(props.provider ?? "");
  const [trackingReference, setTrackingReference] = useState(props.trackingReference ?? "");
  const [estimatedAt, setEstimatedAt] = useState(props.estimatedAt ? new Date(props.estimatedAt).toISOString().slice(0,16) : "");
  const [deliveryStatus, setDeliveryStatus] = useState(props.deliveryStatus ?? "PENDING");
  const [notes, setNotes] = useState(props.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/admin/orders/${props.orderId}/fulfilment`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(status ? { status } : {}),
          ...(props.fulfilmentType !== "STORE_PICKUP" ? {
            provider: provider || null,
            trackingReference: trackingReference || null,
            estimatedAt: estimatedAt ? new Date(estimatedAt).toISOString() : null,
            deliveryStatus, notes: notes || null,
          } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update order.");
      setMessage(data.message ?? "Saved.");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update order.");
    } finally { setBusy(false); }
  }

  const options = nextStatuses[props.orderStatus] ?? [];
  return <section className="mt-6 border-t border-[#eee9df] pt-5">
    <h3 className="font-semibold">Fulfilment management</h3>
    {options.length > 0 && <label className="mt-3 block text-xs">Move order to
      <select value={status} onChange={event => setStatus(event.target.value)} className="mt-1 w-full border border-[#d8d0c3] bg-white p-2 text-sm">
        <option value="">Keep current status</option>
        {options.filter(value => value !== "READY_FOR_PICKUP" || props.fulfilmentType === "STORE_PICKUP").filter(value => value !== "DISPATCHED" || props.fulfilmentType !== "STORE_PICKUP").map(value => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}
      </select>
    </label>}
    {props.fulfilmentType !== "STORE_PICKUP" && <>
      <label className="mt-3 block text-xs">Delivery provider<input value={provider} onChange={event => setProvider(event.target.value)} maxLength={120} className="mt-1 w-full border border-[#d8d0c3] p-2 text-sm" placeholder="Courier / logistics provider"/></label>
      <label className="mt-3 block text-xs">Tracking reference<input value={trackingReference} onChange={event => setTrackingReference(event.target.value)} maxLength={180} className="mt-1 w-full border border-[#d8d0c3] p-2 text-sm" placeholder="Waybill or tracking number"/></label>
      <label className="mt-3 block text-xs">Estimated delivery<input type="datetime-local" value={estimatedAt} onChange={event => setEstimatedAt(event.target.value)} className="mt-1 w-full border border-[#d8d0c3] p-2 text-sm"/></label>
      <label className="mt-3 block text-xs">Delivery status<select value={deliveryStatus} onChange={event => setDeliveryStatus(event.target.value)} className="mt-1 w-full border border-[#d8d0c3] bg-white p-2 text-sm">{deliveryStatuses.map(value=><option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</select></label>
      <label className="mt-3 block text-xs">Delivery notes<textarea value={notes} onChange={event => setNotes(event.target.value)} maxLength={1500} rows={3} className="mt-1 w-full border border-[#d8d0c3] p-2 text-sm"/></label>
    </>}
    <button type="button" disabled={busy || (!status && props.fulfilmentType === "STORE_PICKUP")} onClick={save} className="button mt-4 disabled:opacity-50">{busy ? "Saving..." : "Save fulfilment update"}</button>
    {message && <p className="mt-2 text-xs" role="status">{message}</p>}
    {props.orderStatus === "PENDING_PAYMENT" && <p className="mt-3 text-xs text-[#8a642f]">An order can only be confirmed after its full payment has been recorded.</p>}
  </section>;
}
