import { PaymentCallback } from "@/components/payments/payment-callback";
type Props = { searchParams: Promise<{ reference?: string; trxref?: string }> };
export const dynamic = "force-dynamic";
export default async function PaymentCallbackPage({ searchParams }: Props) {
  const params = await searchParams;
  return <PaymentCallback reference={params.reference ?? params.trxref ?? ""} />;
}
