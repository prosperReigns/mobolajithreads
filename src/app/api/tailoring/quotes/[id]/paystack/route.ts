import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getPaymentProvider } from "@/lib/payments/provider";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
export async function POST(_request: Request, context: Context) {
  const customer = await getCurrentUser();
  if (!customer || customer.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const provider = getPaymentProvider();
  if (!provider) return NextResponse.json({ error: "Paystack test checkout is not configured yet." }, { status: 503 });
  const { id } = await context.params;
  const quote = await prisma.tailoringQuote.findFirst({ where: { id, request: { customerId: customer.id } }, include: { request: true } });
  if (!quote) return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
  if (quote.status !== "ACCEPTED" || (quote.expiresAt && quote.expiresAt <= new Date())) return NextResponse.json({ error: "This quotation is not currently payable." }, { status: 409 });
  const cancellation = await prisma.tailoringCancellation.findFirst({ where: { quoteId: id, status: { in: ["PENDING", "APPROVED"] } }, select: { id: true } });
  if (cancellation) return NextResponse.json({ error: "A cancellation request is pending or approved. Further payments are disabled." }, { status: 409 });
  const pending = await prisma.payment.findFirst({ where: { tailoringQuoteId: id, status: { in: ["PENDING", "REQUIRES_VERIFICATION", "REQUIRES_REVIEW"] } }, select: { id: true } });
  if (pending) return NextResponse.json({ error: "A payment attempt or transfer is already awaiting confirmation." }, { status: 409 });
  const paid = Number(quote.amountPaid);
  const requiredNow = paid + 0.001 < Number(quote.depositRequired) ? Number(quote.depositRequired) - paid : Number(quote.total) - paid;
  if (requiredNow <= 0.001) return NextResponse.json({ error: "This quotation has no payment due." }, { status: 409 });
  const amountKobo = Math.round(requiredNow * 100);
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) return NextResponse.json({ error: "Invalid quotation balance." }, { status: 400 });
  const reference = `MTPS-${randomBytes(18).toString("hex")}`;
  const payment = await prisma.payment.create({ data: { tailoringQuoteId: id, method: "PAYSTACK", status: "PENDING", amount: requiredNow, currency: "NGN", providerReference: reference } });
  try {
    const base = process.env.NEXT_PUBLIC_SITE_URL;
    if (!base) throw new Error("NEXT_PUBLIC_SITE_URL is not configured.");
    const checkout = await provider.initialize({ amountKobo, customer: { email: customer.email, name: customer.fullName, phone: customer.phone }, reference, callbackUrl: `${base.replace(/\/$/, "")}/payments/callback`, metadata: { payment_id: payment.id, quote_id: quote.id, quote_number: quote.quoteNumber, request_id: quote.requestId, payment_type: "tailoring" } });
    await prisma.payment.update({ where: { id: payment.id }, data: { gatewayAccessCode: checkout.accessCode, initializedAt: new Date() } });
    return NextResponse.json({ authorizationUrl: checkout.authorizationUrl, reference });
  } catch {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: "Paystack initialization failed." } });
    return NextResponse.json({ error: "Could not initialize Paystack checkout. Please try again." }, { status: 502 });
  }
}
