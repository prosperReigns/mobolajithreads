import "server-only";

export type PaymentInitialization = { reference: string; authorizationUrl: string; accessCode?: string };
export type PaymentVerification = { reference: string; amountKobo: number; currency: string; successful: boolean; transactionId?: string };
export type PaymentCustomer = { email: string; name: string; phone?: string | null };
export interface PaymentProvider {
  readonly name: "PAYSTACK";
  initialize(input: { amountKobo: number; customer: PaymentCustomer; reference: string; callbackUrl: string; metadata?: Record<string, string | undefined> }): Promise<PaymentInitialization>;
  verify(reference: string): Promise<PaymentVerification>;
}

function paystackSecret() {
  if (process.env.PAYSTACK_MODE !== "test") throw new Error("Paystack is disabled. Configure PAYSTACK_MODE=test to enable test transactions.");
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key || !key.startsWith("sk_test_")) throw new Error("A Paystack test secret key (sk_test_) is required.");
  return key;
}

async function paystackRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    cache: "no-store",
    headers: { Authorization: `Bearer ${paystackSecret()}`, "Content-Type": "application/json", ...init?.headers },
  });
  const payload = await response.json().catch(() => null) as { status?: boolean; message?: string; data?: T } | null;
  if (!response.ok || !payload?.status || !payload.data) throw new Error(payload?.message || "Paystack request failed.");
  return payload.data;
}

export const paystackProvider: PaymentProvider = {
  name: "PAYSTACK",
  async initialize(input) {
    if (!Number.isSafeInteger(input.amountKobo) || input.amountKobo <= 0) throw new Error("Invalid payment amount.");
    const data = await paystackRequest<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email: input.customer.email,
        amount: input.amountKobo,
        currency: "NGN",
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: { ...input.metadata, customer_name: input.customer.name, phone: input.customer.phone || undefined },
      }),
    });
    if (!data.authorization_url || new URL(data.authorization_url).hostname !== "checkout.paystack.com" || data.reference !== input.reference) throw new Error("Paystack returned an invalid checkout response.");
    return { reference: data.reference, authorizationUrl: data.authorization_url, accessCode: data.access_code };
  },
  async verify(reference) {
    const data = await paystackRequest<{ id: number; status: string; reference: string; amount: number; currency: string }>(`/transaction/verify/${encodeURIComponent(reference)}`);
    return {
      reference: data.reference,
      amountKobo: Number(data.amount),
      currency: data.currency,
      successful: data.status === "success",
      transactionId: String(data.id),
    };
  },
};

export function getPaymentProvider(): PaymentProvider | null {
  return process.env.PAYSTACK_MODE === "test" && process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_test_") ? paystackProvider : null;
}
