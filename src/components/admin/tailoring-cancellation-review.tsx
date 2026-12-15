"use client";
import { useState } from "react";

export function TailoringCancellationReview({ cancellationId, status, refundAmount, retainedAmount }: {
  cancellationId: string; status: string; refundAmount: number; retainedAmount: number;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function decide(decision: "APPROVE" | "REJECT") {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/admin/tailoring/cancellations/${cancellationId}/review`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, adminNote: note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Review failed.");
      setMessage(decision === "APPROVE" ? "Cancellation approved. Process the refund separately." : "Cancellation request rejected.");
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Review failed."); }
    finally { setBusy(false); }
  }
  return <div className="mt-3 border-t border-[#eee9df] pt-3 text-sm">
    <p>Status: <strong>{status}</strong></p>
    <p>Proposed customer refund: ₦{refundAmount.toLocaleString("en-NG")} · Business retains: ₦{retainedAmount.toLocaleString("en-NG")}</p>
    {status === "PENDING" && <>
      <textarea value={note} onChange={event => setNote(event.target.value)} rows={2} maxLength={1500} placeholder="Optional admin note" className="mt-2 w-full border border-[#d8d0c3] p-2 text-sm" />
      <div className="mt-2 flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => decide("APPROVE")} className="button disabled:opacity-50">Approve cancellation</button>
        <button disabled={busy} onClick={() => decide("REJECT")} className="border border-[#d8d0c3] px-4 py-2 text-sm disabled:opacity-50">Reject</button>
      </div>
    </>}
    {message && <p className="mt-2 text-xs" role="status">{message}</p>}
  </div>;
}
