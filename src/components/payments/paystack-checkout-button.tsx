"use client";
import { useState } from "react";
export function PaystackCheckoutButton({ endpoint, label = "Pay securely with Paystack" }: { endpoint: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function start() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(endpoint, { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.authorizationUrl) throw new Error(data.error || "Could not start Paystack checkout.");
      window.location.assign(data.authorizationUrl);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start checkout.");
      setBusy(false);
    }
  }
  return <div className="mt-3">
    <button type="button" onClick={start} disabled={busy} className="button w-full disabled:opacity-50">{busy ? "Connecting to Paystack..." : label}</button>
    {message && <p className="mt-2 text-xs text-red-700" role="alert">{message}</p>}
    <p className="mt-2 text-[11px] text-[#77736b]">Secure Paystack test checkout. No live charge will be made.</p>
  </div>;
}
