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
  const order = await prisma.order.findFirst({ where: { id, customerId: customer.id }, include: { reservations: true } });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.origin !== "ONLINE_STORE" || ["CANCELLED", "COMPLETED"].includes(order.status)) return NextResponse.json({ error: "This order cannot accept online payment." }, { status: 409 });
  const outstanding = Number(order.total) - Number(order.amountPaid);
  if (outstanding <= 0.001) return NextResponse.json({ error: "This order has no outstanding balance." }, { status: 409 });
  if (order.status === "PENDING_PAYMENT" && (!order.reservations.length || order.reservations.some(item => item.status !== "ACTIVE" || item.expiresAt <= new Date()))) return NextResponse.json({ error: "The stock reservation has expired. Please contact the shop before paying." }, { status: 409 });
  const pending = await prisma.payment.findFirst({ where: { orderId: id, status: { in: ["PENDING", "REQUIRES_VERIFICATION", "REQUIRES_REVIEW"] } }, select: { id: true } });
  if (pending) return NextResponse.json({ error: "A payment attempt or transfer is already awaiting confirmation." }, { status: 409 });
  const reference = `MTPS-${randomBytes(18).toString("hex")}`;
  const amountKobo = Math.round(outstanding * 100);
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) return NextResponse.json({ error: "Invalid outstanding balance." }, { status: 400 });
  const payment = await prisma.$transaction(async tx => {
    if (order.status === "PENDING_PAYMENT") await tx.inventoryReservation.updateMany({ where: { orderId: id, status: "ACTIVE" }, data: { expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });
    return tx.payment.create({ data: { orderId: id, method: "PAYSTACK", status: "PENDING", amount: outstanding, currency: "NGN", providerReference: reference } });
  });
  try {
    const base = process.env.NEXT_PUBLIC_SITE_URL;
    if (!base) throw new Error("NEXT_PUBLIC_SITE_URL is not configured.");
    const checkout = await provider.initialize({ amountKobo, customer: { email: customer.email, name: customer.fullName, phone: customer.phone }, reference, callbackUrl: `${base.replace(/\/$/, "")}/payments/callback`, metadata: { payment_id: payment.id, order_id: order.id, order_number: order.orderNumber, payment_type: "order" } });
    await prisma.payment.update({ where: { id: payment.id }, data: { gatewayAccessCode: checkout.accessCode, initializedAt: new Date() } });
    return NextResponse.json({ authorizationUrl: checkout.authorizationUrl, reference });
  } catch (error) {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: error instanceof Error ? error.message : "Paystack initialization failed." } });
    return NextResponse.json({ error: "Could not initialize Paystack checkout. Please try again." }, { status: 502 });
  }
}
