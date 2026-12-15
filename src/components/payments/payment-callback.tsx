"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
export function PaymentCallback({ reference }: { reference: string }) {
  const [message, setMessage] = useState(reference ? "Checking your payment with Paystack..." : "No payment reference was returned.");
  const [status, setStatus] = useState<"checking" | "success" | "review" | "failed">(reference ? "checking" : "failed");
  useEffect(() => {
    if (!reference) return;
    let active = true;
    fetch(`/api/payments/verify?reference=${encodeURIComponent(reference)}`, { method: "POST", cache: "no-store" })
      .then(async response => { const data = await response.json(); if (!response.ok && response.status !== 202) throw new Error(data.error || "Payment verification failed."); return data; })
      .then(data => { if (!active) return; if (data.status === "SUCCESS") { setStatus("success"); setMessage("Payment confirmed. Your order or tailoring request has been updated."); } else if (data.status === "REQUIRES_REVIEW") { setStatus("review"); setMessage("Paystack received your payment, but the shop needs to review it before proceeding."); } else { setStatus("failed"); setMessage(data.message || "Payment has not been confirmed. You can retry from your account."); } })
      .catch(error => { if (active) { setStatus("failed"); setMessage(error instanceof Error ? error.message : "Could not verify payment."); } });
    return () => { active = false; };
  }, [reference]);
  return <section className="content-section container max-w-2xl text-center">
    <p className="eyebrow">Paystack checkout</p>
    <h1 className="font-serif text-4xl">Payment status</h1>
    <p className="mt-4 text-sm" role="status">{message}</p>
    {status === "checking" && <p className="mt-3 text-xs text-[#77736b]">Please keep this page open while verification completes.</p>}
    {status === "success" && <Link href="/account/orders" className="button mt-6 inline-flex">View my orders</Link>}
    {(status === "review" || status === "failed") && <Link href="/account" className="button mt-6 inline-flex">Return to my account</Link>}
  </section>;
}
