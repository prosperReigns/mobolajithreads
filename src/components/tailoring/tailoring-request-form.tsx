"use client";
import { useState } from "react";
import Link from "next/link";

const field = "mt-2 w-full border border-[#d8d0c3] bg-[#fffefa] px-3 py-3 text-sm outline-none focus:border-[#a77a43]";
export function TailoringRequestForm({ signedIn, initialInspiration = "" }: { signedIn: boolean; initialInspiration?: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(""); setSuccess(false);
    try {
      const response = await fetch("/api/tailoring/requests", { method: "POST", body: new FormData(event.currentTarget) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Your request could not be submitted.");
      (event.currentTarget as HTMLFormElement).reset();
      setSuccess(true);
      setMessage(`Request ${data.request.requestNumber} has been received. You can follow its progress from your account.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Your request could not be submitted.");
    } finally { setBusy(false); }
  }

  if (!signedIn) return <div className="mt-8 border border-[#e7e2d8] bg-[#fffefa] p-6">
    <h2 className="font-serif text-2xl">Ready to start your design?</h2>
    <p className="mt-2 text-sm text-[#77736b]">Sign in or create an account to submit a tailoring request and track quotations and production updates.</p>
    <div className="mt-5 flex flex-wrap gap-3"><Link className="button" href="/account/login?next=/custom-tailoring">Sign in</Link><Link className="button button-outline" href="/account/register">Create account</Link></div>
  </div>;

  return <form onSubmit={submit} className="mt-8 grid gap-5 border border-[#e7e2d8] bg-[#fffefa] p-6">
    <div><h2 className="font-serif text-2xl">Submit a tailoring request</h2><p className="mt-2 text-sm text-[#77736b]">Share the outfit you have in mind. Our team will review it and prepare a quotation before production begins.</p></div>
    <label className="text-sm">What would you like us to make?
      <input className={field} name="clothingType" required minLength={2} maxLength={120} placeholder="e.g. Senator two-piece, Agbada, suit" />
    </label>
    <label className="text-sm">Describe your design
      <textarea className={field} name="designDescription" required minLength={20} maxLength={5000} rows={5} defaultValue={initialInspiration ? `I would like to use “${initialInspiration}” from the Mobolaji Threads lookbook as inspiration. Please discuss a bespoke interpretation with me. ` : ""} placeholder="Describe the style, fabric, colour, fit, occasion and any details that matter to you." />
    </label>
    <label className="text-sm">Reference photographs (optional, up to 5)
      <input className={field} type="file" name="references" accept="image/jpeg,image/png,image/webp,image/avif" multiple />
      <span className="mt-1 block text-xs text-[#77736b]">JPG, PNG, WebP or AVIF. Maximum 8 MB per image.</span>
    </label>
    <label className="text-sm">Preferred completion date (optional)
      <input className={field} type="date" name="preferredCompletionAt" min={new Date().toISOString().slice(0,10)} />
      <span className="mt-1 block text-xs text-[#77736b]">This is a preference, not a confirmed completion date.</span>
    </label>
    <label className="text-sm">Additional instructions (optional)
      <textarea className={field} name="specialInstructions" maxLength={2000} rows={3} placeholder="Fabric arrangements, event details or other notes." />
    </label>
    <p className="text-xs leading-6 text-[#77736b]">Submitting a request does not confirm an order or start production. We will discuss measurements, fabric and design details, then send a quotation. Production starts only after you accept the quotation and the required deposit is confirmed. Standard production takes 14 calendar days from the confirmed production start date.</p>
    {message && <p role={success ? "status" : "alert"} className={success ? "text-sm text-green-800" : "text-sm text-red-700"}>{message}</p>}
    <button className="button w-fit" disabled={busy}>{busy ? "Submitting…" : "Submit tailoring request"}</button>
  </form>;
}
