import "server-only";
import { timingSafeEqual, createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { PaymentVerification } from "@/lib/payments/provider";

function equalHex(expected: string, received: string) {
  if (!/^[0-9a-f]{128}$/i.test(received)) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(received, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyPaystackWebhookSignature(rawBody: string, signature: string | null, legacySignature: string | null) {
  const signingSecret = process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET;
  if (signature && signingSecret?.startsWith("whsec_")) {
    const parts = signature.split(",");
    const timestamp = parts.map(part => part.trim()).find(part => part.startsWith("t="))?.slice(2);
    const signatures = parts.map(part => part.trim()).filter(part => part.startsWith("v1=")).map(part => part.slice(3).split(":").at(-1) || "");
    const seconds = Number(timestamp);
    if (!timestamp || !Number.isInteger(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300 || signatures.length === 0) return false;
    const expected = createHmac("sha512", signingSecret).update(`${timestamp}.${rawBody}`).digest("hex");
    return signatures.some(candidate => equalHex(expected, candidate));
  }
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (legacySignature && secretKey?.startsWith("sk_test_")) {
    const expected = createHmac("sha512", secretKey).update(rawBody).digest("hex");
    return equalHex(expected, legacySignature);
  }
  return false;
}

export async function settlePaystackPayment(reference: string, verification: PaymentVerification) {
  return prisma.$transaction(async tx => {
    const payment = await tx.payment.findUnique({ where: { providerReference: reference } });
    if (!payment || payment.method !== "PAYSTACK") return { outcome: "NOT_FOUND" as const };
    if (payment.status === "SUCCESS") return { outcome: "ALREADY_SETTLED" as const };
    if (payment.status === "REQUIRES_REVIEW") return { outcome: "REQUIRES_REVIEW" as const };
    if (payment.status !== "PENDING") return { outcome: "NOT_PENDING" as const };

    const expectedKobo = Math.round(Number(payment.amount) * 100);
    if (!verification.successful) {
      await tx.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED", failureReason: "Paystack verification did not return success." } });
      return { outcome: "FAILED" as const };
    }
    if (verification.reference !== reference || verification.amountKobo !== expectedKobo || verification.currency !== "NGN") {
      await tx.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "REQUIRES_REVIEW", providerTransactionId: verification.transactionId, verifiedAt: new Date(), failureReason: "Verified Paystack transaction did not match the expected reference, amount or NGN currency." } });
      const owner = payment.orderId
        ? await tx.order.findUnique({ where: { id: payment.orderId }, select: { customerId: true } })
        : payment.tailoringQuoteId
          ? await tx.tailoringQuote.findUnique({ where: { id: payment.tailoringQuoteId }, select: { request: { select: { customerId: true } } } })
          : null;
      const admin = await tx.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
      if (admin) await tx.notification.create({ data: { userId: admin.id, title: "Paystack payment needs review", message: `Paystack reference ${reference} succeeded but its details do not match the expected payment. Reconcile it manually.`, link: payment.orderId ? `/admin/orders/${payment.orderId}` : "/admin/tailoring" } });
      if (owner) {
        const customerId = "customerId" in owner ? owner.customerId : owner.request.customerId;
        await tx.notification.create({ data: { userId: customerId, title: "Payment under review", message: "Your payment was received by the payment provider and is being checked by Mobolaji Threads.", link: payment.orderId ? `/account/orders/${payment.orderId}` : "/account/tailoring" } });
      }
      return { outcome: "REQUIRES_REVIEW" as const };
    }

    if (payment.orderId) {
      const order = await tx.order.findUnique({ where: { id: payment.orderId }, include: { reservations: true } });
      if (!order || order.origin !== "ONLINE_STORE" || ["CANCELLED", "COMPLETED"].includes(order.status)) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "REQUIRES_REVIEW", providerTransactionId: verification.transactionId, verifiedAt: new Date(), failureReason: "Order is no longer eligible for automatic settlement." } });
        return { outcome: "REQUIRES_REVIEW" as const };
      }
      const newPaid = Number(order.amountPaid) + Number(payment.amount);
      if (newPaid > Number(order.total) + 0.001) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "REQUIRES_REVIEW", providerTransactionId: verification.transactionId, verifiedAt: new Date(), failureReason: "Payment would exceed the outstanding order balance." } });
        return { outcome: "REQUIRES_REVIEW" as const };
      }
      const fullyPaid = newPaid + 0.001 >= Number(order.total);
      if (fullyPaid && order.status === "PENDING_PAYMENT" && (!order.reservations.length || order.reservations.some(item => item.status !== "ACTIVE" || item.expiresAt <= new Date()))) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "REQUIRES_REVIEW", providerTransactionId: verification.transactionId, verifiedAt: new Date(), failureReason: "Payment succeeded after the stock reservation expired; administrator reconciliation is required." } });
        const admin = await tx.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
        if (admin) await tx.notification.create({ data: { userId: admin.id, title: "Successful payment; stock reservation expired", message: `Paystack payment for order ${order.orderNumber} requires manual reconciliation.`, link: `/admin/orders/${order.id}` } });
        return { outcome: "REQUIRES_REVIEW" as const };
      }
      const changed = await tx.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "SUCCESS", providerTransactionId: verification.transactionId, verifiedAt: new Date(), paidAt: new Date() } });
      if (changed.count !== 1) return { outcome: "ALREADY_SETTLED" as const };
      if (fullyPaid && order.status === "PENDING_PAYMENT") {
        const consumed = await tx.inventoryReservation.updateMany({ where: { orderId: order.id, status: "ACTIVE", expiresAt: { gt: new Date() } }, data: { status: "CONSUMED", consumedAt: new Date() } });
        if (consumed.count !== order.reservations.length) throw new Error("Stock reservation changed during payment settlement.");
      }
      await tx.order.update({ where: { id: order.id }, data: { amountPaid: newPaid, ...(fullyPaid && order.status === "PENDING_PAYMENT" ? { status: "CONFIRMED" } : {}) } });
      await tx.notification.create({ data: { userId: order.customerId, title: "Paystack payment confirmed", message: `Your payment for order ${order.orderNumber} has been confirmed.`, link: `/account/orders/${order.id}` } });
      return { outcome: "SETTLED" as const };
    }

    if (payment.tailoringQuoteId) {
      const quote = await tx.tailoringQuote.findUnique({ where: { id: payment.tailoringQuoteId }, include: { request: true } });
      if (!quote || quote.status !== "ACCEPTED") {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "REQUIRES_REVIEW", providerTransactionId: verification.transactionId, verifiedAt: new Date(), failureReason: "Tailoring quotation is no longer eligible for automatic settlement." } });
        return { outcome: "REQUIRES_REVIEW" as const };
      }
      const cancellation = await tx.tailoringCancellation.findFirst({ where: { quoteId: quote.id, status: { in: ["PENDING", "APPROVED"] } }, select: { id: true } });
      const newPaid = Number(quote.amountPaid) + Number(payment.amount);
      if (cancellation || newPaid > Number(quote.total) + 0.001) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "REQUIRES_REVIEW", providerTransactionId: verification.transactionId, verifiedAt: new Date(), failureReason: cancellation ? "A tailoring cancellation is pending or approved." : "Payment exceeds the quotation balance." } });
        const admin = await tx.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
        if (admin) await tx.notification.create({ data: { userId: admin.id, title: "Tailoring payment needs review", message: `Paystack payment for quotation ${quote.quoteNumber} requires manual reconciliation.`, link: `/admin/tailoring/${quote.requestId}` } });
        return { outcome: "REQUIRES_REVIEW" as const };
      }
      const changed = await tx.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "SUCCESS", providerTransactionId: verification.transactionId, verifiedAt: new Date(), paidAt: new Date() } });
      if (changed.count !== 1) return { outcome: "ALREADY_SETTLED" as const };
      await tx.tailoringQuote.update({ where: { id: quote.id }, data: { amountPaid: newPaid } });
      let productionStarted = false;
      if (newPaid + 0.001 >= Number(quote.depositRequired) && quote.request.status === "ACCEPTED") {
        const startedAt = new Date();
        const dueAt = new Date(startedAt);
        dueAt.setDate(dueAt.getDate() + 14);
        await tx.tailoringRequest.update({ where: { id: quote.requestId }, data: { status: "IN_PRODUCTION", productionStartedAt: startedAt, productionDueAt: dueAt } });
        await tx.tailoringUpdate.create({ data: { requestId: quote.requestId, status: "IN_PRODUCTION", message: `Production has started after Paystack confirmed the required deposit. Target completion: ${dueAt.toLocaleDateString("en-NG")} (14 calendar days).` } });
        productionStarted = true;
      }
      await tx.notification.create({ data: { userId: quote.request.customerId, title: "Paystack tailoring payment confirmed", message: productionStarted ? "Your deposit is confirmed and production has started." : "Your tailoring payment has been confirmed.", link: "/account/tailoring" } });
      return { outcome: "SETTLED" as const };
    }
    return { outcome: "NOT_LINKED" as const };
  });
}
