import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import { prisma } from "../../src/lib/prisma";
import { settlePaystackPayment } from "../../src/lib/payments/settlement";

const created: Array<() => Promise<unknown>> = [];
const verification = (reference: string, amountKobo: number) => ({
  reference, amountKobo, currency: "NGN", successful: true, transactionId: `txn_${reference}`,
});

async function makeOrderFixture(options: { total?: number; reservationExpiresAt?: Date } = {}) {
  const suffix = randomUUID();
  const user = await prisma.user.create({ data: {
    fullName: "Payment Integration Test", email: `payment-${suffix}@example.test`,
    passwordHash: "test-only-not-a-real-password",
  }});
  const category = await prisma.productCategory.create({ data: { name: `Test ${suffix}`, slug: `test-${suffix}` } });
  const product = await prisma.product.create({ data: {
    categoryId: category.id, name: `Test product ${suffix}`, slug: `test-product-${suffix}`, basePrice: 1000,
  }});
  const variant = await prisma.productVariant.create({ data: {
    productId: product.id, sku: `SKU-${suffix}`, stockQuantity: 0,
  }});
  const total = options.total ?? 1000;
  const order = await prisma.order.create({ data: {
    orderNumber: `TEST-${suffix}`, customerId: user.id, status: "PENDING_PAYMENT",
    fulfilmentType: "STORE_PICKUP", origin: "ONLINE_STORE", subtotal: total, total, amountPaid: 0,
  }});
  const reservation = await prisma.inventoryReservation.create({ data: {
    orderId: order.id, variantId: variant.id, quantity: 1,
    expiresAt: options.reservationExpiresAt ?? new Date(Date.now() + 30 * 60 * 1000),
  }});
  const payments: string[] = [];
  async function addPayment(amount: number) {
    const reference = `MT-TEST-${randomUUID()}`;
    const payment = await prisma.payment.create({ data: {
      orderId: order.id, method: "PAYSTACK", status: "PENDING", amount, currency: "NGN", providerReference: reference,
    }});
    payments.push(payment.id);
    return reference;
  }
  created.push(async () => {
    await prisma.payment.deleteMany({ where: { id: { in: payments } } });
    await prisma.order.deleteMany({ where: { id: order.id } });
    await prisma.product.deleteMany({ where: { id: product.id } });
    await prisma.productCategory.deleteMany({ where: { id: category.id } });
    await prisma.user.deleteMany({ where: { id: user.id } });
  });
  return { user, order, reservation, addPayment };
}

async function makeTailoringFixture() {
  const suffix = randomUUID();
  const user = await prisma.user.create({ data: {
    fullName: "Tailoring Payment Test", email: `tailoring-${suffix}@example.test`,
    passwordHash: "test-only-not-a-real-password",
  }});
  const request = await prisma.tailoringRequest.create({ data: {
    requestNumber: `TR-TEST-${suffix}`, customerId: user.id, clothingType: "Senator",
    designDescription: "Integration test tailoring request", status: "ACCEPTED",
  }});
  const quote = await prisma.tailoringQuote.create({ data: {
    quoteNumber: `TQ-TEST-${suffix}`, requestId: request.id, tailoringPrice: 10000,
    additionalCharges: 0, total: 10000, depositRequired: 5000, amountPaid: 0, status: "ACCEPTED",
    acceptedAt: new Date(),
  }});
  const reference = `MT-TAILOR-${randomUUID()}`;
  const payment = await prisma.payment.create({ data: {
    tailoringQuoteId: quote.id, method: "PAYSTACK", status: "PENDING", amount: 5000,
    currency: "NGN", providerReference: reference,
  }});
  const paymentIds = [payment.id];
  async function addPayment(amount: number) {
    const nextReference = `MT-TAILOR-${randomUUID()}`;
    const nextPayment = await prisma.payment.create({ data: {
      tailoringQuoteId: quote.id, method: "PAYSTACK", status: "PENDING", amount,
      currency: "NGN", providerReference: nextReference,
    }});
    paymentIds.push(nextPayment.id);
    return nextReference;
  }
  created.push(async () => {
    await prisma.payment.deleteMany({ where: { id: { in: paymentIds } } });
    await prisma.tailoringCancellation.deleteMany({ where: { quoteId: quote.id } });
    await prisma.tailoringQuote.deleteMany({ where: { id: quote.id } });
    await prisma.tailoringRequest.deleteMany({ where: { id: request.id } });
    await prisma.user.deleteMany({ where: { id: user.id } });
  });
  return { user, request, quote, payment, reference, addPayment };
}

after(async () => {
  for (const cleanup of created.reverse()) await cleanup();
  await prisma.$disconnect();
});

describe("Paystack settlement against MySQL", () => {
  it("settles a full order payment once and consumes its stock reservation", async () => {
    const fixture = await makeOrderFixture();
    const reference = await fixture.addPayment(1000);
    assert.deepEqual(await settlePaystackPayment(reference, verification(reference, 100000)), { outcome: "SETTLED" });
    assert.deepEqual(await settlePaystackPayment(reference, verification(reference, 100000)), { outcome: "ALREADY_SETTLED" });
    const order = await prisma.order.findUniqueOrThrow({ where: { id: fixture.order.id } });
    const payment = await prisma.payment.findUniqueOrThrow({ where: { providerReference: reference } });
    const reservation = await prisma.inventoryReservation.findUniqueOrThrow({ where: { id: fixture.reservation.id } });
    assert.equal(order.status, "CONFIRMED");
    assert.equal(Number(order.amountPaid), 1000);
    assert.equal(payment.status, "SUCCESS");
    assert.equal(reservation.status, "CONSUMED");
    assert.equal(await prisma.notification.count({ where: { userId: fixture.user.id, title: "Paystack payment confirmed" } }), 1);
  });

  it("applies separate partial and balance payments without losing the running total", async () => {
    const fixture = await makeOrderFixture();
    const first = await fixture.addPayment(400);
    const second = await fixture.addPayment(600);
    assert.deepEqual(await settlePaystackPayment(first, verification(first, 40000)), { outcome: "SETTLED" });
    assert.deepEqual(await settlePaystackPayment(second, verification(second, 60000)), { outcome: "SETTLED" });
    const order = await prisma.order.findUniqueOrThrow({ where: { id: fixture.order.id } });
    assert.equal(Number(order.amountPaid), 1000);
    assert.equal(order.status, "CONFIRMED");
  });

  it("serializes simultaneous payment callbacks for one order", async () => {
    const fixture = await makeOrderFixture();
    const first = await fixture.addPayment(400);
    const second = await fixture.addPayment(600);
    const results = await Promise.all([
      settlePaystackPayment(first, verification(first, 40000)),
      settlePaystackPayment(second, verification(second, 60000)),
    ]);
    assert.deepEqual(results.map(result => result.outcome).sort(), ["SETTLED", "SETTLED"]);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: fixture.order.id } });
    assert.equal(Number(order.amountPaid), 1000);
    assert.equal(order.status, "CONFIRMED");
    assert.equal(await prisma.payment.count({ where: { orderId: fixture.order.id, status: "SUCCESS" } }), 2);
  });

  it("marks an unsuccessful provider verification as failed without crediting the order", async () => {
    const fixture = await makeOrderFixture();
    const reference = await fixture.addPayment(1000);
    assert.deepEqual(await settlePaystackPayment(reference, {
      reference, amountKobo: 100000, currency: "NGN", successful: false,
    }), { outcome: "FAILED" });
    const payment = await prisma.payment.findUniqueOrThrow({ where: { providerReference: reference } });
    const order = await prisma.order.findUniqueOrThrow({ where: { id: fixture.order.id } });
    assert.equal(payment.status, "FAILED");
    assert.equal(Number(order.amountPaid), 0);
  });

  it("enforces webhook event idempotency with the database unique key", async () => {
    const eventKey = `integration-${randomUUID()}:charge.success`;
    const event = await prisma.paymentWebhookEvent.create({ data: {
      provider: "PAYSTACK", eventKey, eventType: "charge.success",
      reference: eventKey.split(":")[0], payload: { event: "charge.success" },
    }});
    try {
      await assert.rejects(
        prisma.paymentWebhookEvent.create({ data: {
          provider: "PAYSTACK", eventKey, eventType: "charge.success",
          reference: event.reference, payload: { event: "charge.success" },
        }}),
        error => Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002"),
      );
    } finally {
      await prisma.paymentWebhookEvent.delete({ where: { id: event.id } });
    }
  });

  it("holds a successful payment for review when the stock reservation has expired", async () => {
    const fixture = await makeOrderFixture({ reservationExpiresAt: new Date(Date.now() - 60_000) });
    const reference = await fixture.addPayment(1000);
    assert.deepEqual(await settlePaystackPayment(reference, verification(reference, 100000)), { outcome: "REQUIRES_REVIEW" });
    const payment = await prisma.payment.findUniqueOrThrow({ where: { providerReference: reference } });
    const order = await prisma.order.findUniqueOrThrow({ where: { id: fixture.order.id } });
    assert.equal(payment.status, "REQUIRES_REVIEW");
    assert.equal(order.status, "PENDING_PAYMENT");
    assert.equal(Number(order.amountPaid), 0);
  });

  it("routes a mismatched provider amount to manual review without crediting the order", async () => {
    const fixture = await makeOrderFixture();
    const reference = await fixture.addPayment(1000);
    assert.deepEqual(await settlePaystackPayment(reference, verification(reference, 99999)), { outcome: "REQUIRES_REVIEW" });
    const payment = await prisma.payment.findUniqueOrThrow({ where: { providerReference: reference } });
    const order = await prisma.order.findUniqueOrThrow({ where: { id: fixture.order.id } });
    assert.equal(payment.status, "REQUIRES_REVIEW");
    assert.equal(Number(order.amountPaid), 0);
  });

  it("starts tailoring production only after the required deposit is confirmed", async () => {
    const fixture = await makeTailoringFixture();
    assert.deepEqual(await settlePaystackPayment(fixture.reference, verification(fixture.reference, 500000)), { outcome: "SETTLED" });
    const quote = await prisma.tailoringQuote.findUniqueOrThrow({ where: { id: fixture.quote.id } });
    const request = await prisma.tailoringRequest.findUniqueOrThrow({ where: { id: fixture.request.id } });
    assert.equal(Number(quote.amountPaid), 5000);
    assert.equal(request.status, "IN_PRODUCTION");
    assert.ok(request.productionDueAt);
    assert.equal(await prisma.tailoringUpdate.count({ where: { requestId: fixture.request.id, status: "IN_PRODUCTION" } }), 1);
  });

  it("serializes simultaneous tailoring deposit/balance callbacks and starts production once", async () => {
    const fixture = await makeTailoringFixture();
    const second = await fixture.addPayment(5000);
    const results = await Promise.all([
      settlePaystackPayment(fixture.reference, verification(fixture.reference, 500000)),
      settlePaystackPayment(second, verification(second, 500000)),
    ]);
    assert.deepEqual(results.map(result => result.outcome).sort(), ["SETTLED", "SETTLED"]);
    const quote = await prisma.tailoringQuote.findUniqueOrThrow({ where: { id: fixture.quote.id } });
    const request = await prisma.tailoringRequest.findUniqueOrThrow({ where: { id: fixture.request.id } });
    assert.equal(Number(quote.amountPaid), 10000);
    assert.equal(request.status, "IN_PRODUCTION");
    assert.equal(await prisma.tailoringUpdate.count({ where: { requestId: fixture.request.id, status: "IN_PRODUCTION" } }), 1);
  });

  it("does not automatically settle a tailoring payment while cancellation is pending", async () => {
    const fixture = await makeTailoringFixture();
    await prisma.tailoringCancellation.create({ data: {
      requestId: fixture.request.id, quoteId: fixture.quote.id, customerId: fixture.user.id,
      reason: "Integration test cancellation", depositPaid: 0, refundAmount: 0, retainedAmount: 0,
      policyWindowEndsAt: new Date(Date.now() + 24 * 60 * 60 * 1000), status: "PENDING",
    }});
    assert.deepEqual(await settlePaystackPayment(fixture.reference, verification(fixture.reference, 500000)), { outcome: "REQUIRES_REVIEW" });
    const payment = await prisma.payment.findUniqueOrThrow({ where: { id: fixture.payment.id } });
    const quote = await prisma.tailoringQuote.findUniqueOrThrow({ where: { id: fixture.quote.id } });
    assert.equal(payment.status, "REQUIRES_REVIEW");
    assert.equal(Number(quote.amountPaid), 0);
  });
});
