import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getPaymentProvider } from "@/lib/payments/provider";
import { settlePaystackPayment } from "@/lib/payments/settlement";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const customer = await getCurrentUser();
  if (!customer || customer.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to verify your payment." }, { status: 401 });
  const reference = new URL(request.url).searchParams.get("reference")?.trim();
  if (!reference || reference.length > 120) return NextResponse.json({ error: "Payment reference is required." }, { status: 400 });
  const payment = await prisma.payment.findFirst({ where: { providerReference: reference, method: "PAYSTACK", OR: [{ order: { customerId: customer.id } }, { tailoringQuote: { request: { customerId: customer.id } } }] }, select: { id: true, status: true } });
  if (!payment) return NextResponse.json({ error: "Payment record not found." }, { status: 404 });
  if (payment.status === "SUCCESS") return NextResponse.json({ success: true, status: "SUCCESS", message: "Payment already confirmed." });
  if (payment.status === "REQUIRES_REVIEW") return NextResponse.json({ success: false, status: payment.status, message: "Your payment is being reviewed by the shop." }, { status: 202 });
  const provider = getPaymentProvider();
  if (!provider) return NextResponse.json({ error: "Paystack test verification is not configured." }, { status: 503 });
  try {
    const result = await provider.verify(reference);
    const settled = await settlePaystackPayment(reference, result);
    const status = await prisma.payment.findUnique({ where: { id: payment.id }, select: { status: true } });
    return NextResponse.json({ success: settled.outcome === "SETTLED" || settled.outcome === "ALREADY_SETTLED", status: status?.status ?? "UNKNOWN", message: settled.outcome === "SETTLED" || settled.outcome === "ALREADY_SETTLED" ? "Payment confirmed." : settled.outcome === "REQUIRES_REVIEW" ? "Payment received and referred for administrator review." : settled.outcome === "FAILED" ? "Paystack did not confirm a successful payment." : "Payment status could not be confirmed." }, { status: settled.outcome === "REQUIRES_REVIEW" ? 202 : 200 });
  } catch {
    return NextResponse.json({ error: "Could not verify with Paystack right now. Please try again shortly." }, { status: 502 });
  }
}
