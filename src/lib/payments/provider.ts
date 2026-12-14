export type PaymentInitialization = { reference: string; authorizationUrl: string; accessCode?: string };
export type PaymentVerification = { reference: string; amount: number; currency: "NGN"; successful: boolean };
export type PaymentCustomer = { email: string; name: string; phone?: string | null };
export interface PaymentProvider {
  readonly name: string;
  initialize(input: { amountKobo: number; customer: PaymentCustomer; reference: string; callbackUrl: string }): Promise<PaymentInitialization>;
  verify(reference: string): Promise<PaymentVerification>;
}
/**
 * Gateway adapters implement this contract. No online gateway is enabled until
 * the business selects a provider and its server credentials are configured.
 * Bank-transfer submissions are handled separately through manual verification.
 */
export function getPaymentProvider(): PaymentProvider | null {
  return null;
}
