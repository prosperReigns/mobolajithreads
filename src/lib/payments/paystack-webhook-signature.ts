import { createHmac, timingSafeEqual } from "node:crypto";

function equalHex(expected: string, received: string) {
  if (!/^[0-9a-f]{128}$/i.test(received)) return false;
  const expectedBytes = Buffer.from(expected, "hex");
  const receivedBytes = Buffer.from(received, "hex");
  return expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes);
}

/**
 * Validate Paystack's timestamped signing-secret header. The raw request body
 * must be passed unchanged; parsing and re-serializing JSON invalidates it.
 */
export function verifyPaystackWebhookSignature(
  rawBody: string,
  signature: string | null,
  legacySignature: string | null,
  nowMilliseconds = Date.now(),
) {
  const signingSecret = process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET;
  if (signature && signingSecret?.startsWith("whsec_")) {
    const parts = signature.split(",").map(part => part.trim());
    const timestamp = parts.find(part => part.startsWith("t="))?.slice(2);
    const signatures = parts.filter(part => part.startsWith("v1=")).map(part => part.slice(3).split(":").at(-1) || "");
    const seconds = Number(timestamp);
    if (!timestamp || !/^\d+$/.test(timestamp) || !Number.isSafeInteger(seconds) || Math.abs(nowMilliseconds / 1000 - seconds) > 300 || signatures.length === 0) return false;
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
