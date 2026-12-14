import { CartPageContent } from "@/components/cart/cart-page";
export const metadata = { title: "Shopping Bag" };
export default function CartPage() {
  return <><section className="page-hero"><p className="eyebrow">Your selection</p><h1>Your shopping bag</h1><p>Review your selected pieces before checkout.</p></section><CartPageContent /></>;
}
