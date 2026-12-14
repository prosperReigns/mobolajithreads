import Link from "next/link";
import { requireAdmin } from "@/lib/auth/current-user";
import { SignOutButton } from "@/components/auth/sign-out-button";
export const metadata = { title: "Administration" };
export default async function AdminPage() {
  const admin = await requireAdmin();
  return <><section className="page-hero"><p className="eyebrow">Store management</p><h1>Welcome, {admin.fullName}</h1><p>Your Mobolaji Threads administration workspace.</p></section><section className="content-section container"><div className="product-empty"><h2 className="mb-3 font-serif text-2xl text-[#24231f]">Administration foundation</h2><p>Product, order, tailoring, customer and reporting tools will be connected in the next development stages.</p><div className="mt-6"><SignOutButton /></div><Link className="mt-5 inline-block text-sm underline" href="/">Return to website</Link></div></section></>;
}
