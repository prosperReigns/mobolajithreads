import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getPaymentProvider } from "@/lib/payments/provider";
import { settlePaystackPayment } from "@/lib/payments/settlement";
import { verifyPaystackWebhookSignature } from "@/lib/payments/paystack-webhook-signature";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 1024 * 1024) return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > 1024 * 1024) return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  const valid = verifyPaystackWebhookSignature(rawBody, request.headers.get("paystack-signature"), request.headers.get("x-paystack-signature"));
  if (!valid) return NextResponse.json({ error: "Invalid Paystack signature." }, { status: 401 });
  let body: { event?: unknown; data?: { reference?: unknown } };
  try { body = JSON.parse(rawBody) as typeof body; } catch { return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }); }
  const eventType = typeof body.event === "string" ? body.event : "unknown";
  const reference = typeof body.data?.reference === "string" ? body.data.reference : null;
  // Store a fixed-length digest so the provider/reference/event combination always fits the indexed key column.
  const eventKey = createHash("sha256").update(reference ? `${reference}:${eventType}` : rawBody).digest("hex");
  let eventId: string;
  try {
    const event = await prisma.paymentWebhookEvent.create({ data: { provider: "PAYSTACK", eventKey, eventType, reference, payload: body as never } });
    eventId = event.id;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      const existing = await prisma.paymentWebhookEvent.findUnique({ where: { provider_eventKey: { provider: "PAYSTACK", eventKey } } });
      if (!existing || existing.status === "PROCESSED") return NextResponse.json({ received: true });
      if (existing.status === "PROCESSING" && existing.receivedAt > new Date(Date.now() - 5 * 60 * 1000)) return NextResponse.json({ received: true });
      const retry = await prisma.paymentWebhookEvent.updateMany({ where: { id: existing.id, status: { in: ["FAILED", "PROCESSING"] }, receivedAt: { lte: new Date(Date.now() - 5 * 60 * 1000) } }, data: { status: "PROCESSING", receivedAt: new Date(), errorMessage: null } });
      if (!retry.count) return NextResponse.json({ received: true });
      eventId = existing.id;
    } else {
      return NextResponse.json({ error: "Could not record webhook event." }, { status: 500 });
    }
  }
  try {
    if (["charge.success", "charge.failed"].includes(eventType) && reference) {
      const provider = getPaymentProvider();
      if (!provider) throw new Error("Paystack test provider is not configured.");
      const verified = await provider.verify(reference);
      await settlePaystackPayment(reference, verified);
    }
    await prisma.paymentWebhookEvent.update({ where: { id: eventId }, data: { status: "PROCESSED", processedAt: new Date(), errorMessage: null } });
    return NextResponse.json({ received: true });
  } catch (error) {
    await prisma.paymentWebhookEvent.update({ where: { id: eventId }, data: { status: "FAILED", errorMessage: error instanceof Error ? error.message.slice(0, 1500) : "Webhook processing failed." } });
    return NextResponse.json({ error: "Webhook processing failed; Paystack may retry this event." }, { status: 500 });
  }
}
