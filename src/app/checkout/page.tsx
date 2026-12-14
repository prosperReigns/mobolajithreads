import Link from "next/link";
import { requireCustomer } from "@/lib/auth/current-user";
export const metadata = { title: "Checkout" };
export default async function CheckoutPage() {
  await requireCustomer();
  return <><section className="page-hero"><p className="eyebrow">Secure checkout</p><h1>Complete your order</h1><p>We are preparing the address, delivery and payment steps.</p></section><section className="content-section container"><div className="product-empty"><h2 className="font-serif text-3xl font-normal text-[#24231f]">Checkout is the next commerce milestone.</h2><p>Your shopping bag is saved in this browser. No order or payment has been created yet.</p><Link className="button mt-5" href="/cart">Return to shopping bag</Link></div></section></>;
}
