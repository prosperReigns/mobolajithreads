import { CheckoutForm } from "@/components/checkout/checkout-form";
import { requireCustomer } from "@/lib/auth/current-user";
export const metadata = { title: "Checkout" };
export default async function CheckoutPage() {
  await requireCustomer();
  return <><section className="page-hero"><p className="eyebrow">Secure checkout</p><h1>Complete your order</h1><p>Choose how to receive your pieces and confirm your order details.</p></section><CheckoutForm /></>;
}
