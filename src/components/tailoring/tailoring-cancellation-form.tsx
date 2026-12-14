"use client";
import { useState } from "react";

export function TailoringCancellationForm({ requestId }: { requestId: string }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/tailoring/${requestId}/cancellation`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not submit cancellation request.");
      setMessage(`Request submitted. Proposed refund ₦${Number(data.policy.refundAmount).toLocaleString("en-NG")} and retained amount ₦${Number(data.policy.retainedAmount).toLocaleString("en-NG")}. Await admin review.`);
      setReason("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not submit cancellation request."); }
    finally { setBusy(false); }
  }
  return <div className="mt-4 border-t border-[#eee9df] pt-4">
    <h3 className="text-sm font-semibold">Request cancellation</h3>
    <p className="mt-1 text-xs text-[#77736b]">Within 24 hours of accepting the quotation and placing the order: full deposit refund. After 24 hours: two-thirds of the deposit is refundable and one-third is retained. All requests require administrator approval.</p>
    <textarea value={reason} onChange={event => setReason(event.target.value)} rows={3} maxLength={1500} placeholder="Tell us why you need to cancel..." className="mt-3 w-full border border-[#d8d0c3] bg-white p-3 text-sm" />
    <button type="button" disabled={busy || reason.trim().length < 10} onClick={submit} className="button mt-3 disabled:opacity-50">{busy ? "Submitting..." : "Submit cancellation request"}</button>
    {message && <p className="mt-2 text-xs" role="status">{message}</p>}
  </div>;
}
