import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { afterEach, describe, it } from "node:test";
import { verifyPaystackWebhookSignature } from "../../src/lib/payments/paystack-webhook-signature";

const originalSigningSecret = process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET;
const originalSecretKey = process.env.PAYSTACK_SECRET_KEY;
const now = 1_800_000_000_000;
const body = '{"event":"charge.success","data":{"reference":"MTPS-test"}}';

afterEach(() => {
  if (originalSigningSecret === undefined) delete process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET;
  else process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET = originalSigningSecret;
  if (originalSecretKey === undefined) delete process.env.PAYSTACK_SECRET_KEY;
  else process.env.PAYSTACK_SECRET_KEY = originalSecretKey;
});

function currentSignature(secret: string, timestamp: number, rawBody: string) {
  const digest = createHmac("sha512", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

describe("Paystack timestamped webhook signature", () => {
  it("accepts a valid current signing-secret signature", () => {
    process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET = "whsec_test-signing-secret";
    assert.equal(verifyPaystackWebhookSignature(body, currentSignature(process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET, now / 1000, body), null, now), true);
  });

  it("rejects a body modified after signing", () => {
    process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET = "whsec_test-signing-secret";
    assert.equal(verifyPaystackWebhookSignature(body + " ", currentSignature(process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET, now / 1000, body), null, now), false);
  });

  it("rejects signatures older than the five-minute tolerance", () => {
    process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET = "whsec_test-signing-secret";
    assert.equal(verifyPaystackWebhookSignature(body, currentSignature(process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET, now / 1000 - 301, body), null, now), false);
  });

  it("rejects malformed timestamps and signatures", () => {
    process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET = "whsec_test-signing-secret";
    assert.equal(verifyPaystackWebhookSignature(body, "t=not-a-time,v1=abcd", null, now), false);
    assert.equal(verifyPaystackWebhookSignature(body, "t=1800000000,v1=abcd", null, now), false);
  });

  it("accepts one valid v1 signature among rotated signatures", () => {
    process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET = "whsec_test-signing-secret";
    const valid = currentSignature(process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET, now / 1000, body);
    assert.equal(verifyPaystackWebhookSignature(body, valid + ",v1=" + "0".repeat(128), null, now), true);
  });

  it("does not accept a timestamped signature when the signing secret is absent", () => {
    delete process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET;
    delete process.env.PAYSTACK_SECRET_KEY;
    assert.equal(verifyPaystackWebhookSignature(body, currentSignature("whsec_test-signing-secret", now / 1000, body), null, now), false);
  });
});

describe("Paystack legacy webhook signature", () => {
  it("accepts the legacy raw-body HMAC only with a test secret key", () => {
    delete process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET;
    process.env.PAYSTACK_SECRET_KEY = "sk_test_example";
    const signature = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY).update(body).digest("hex");
    assert.equal(verifyPaystackWebhookSignature(body, null, signature, now), true);
  });

  it("rejects a live key for legacy verification", () => {
    delete process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET;
    process.env.PAYSTACK_SECRET_KEY = "sk_live_not-allowed";
    const signature = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY).update(body).digest("hex");
    assert.equal(verifyPaystackWebhookSignature(body, null, signature, now), false);
  });
});
