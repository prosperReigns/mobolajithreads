import Link from "next/link";
import { requireAdmin } from "@/lib/auth/current-user";
import { SignOutButton } from "@/components/auth/sign-out-button";
export const metadata = { title: "Administration" };
export default async function AdminPage() {
  const admin = await requireAdmin();
  return <><section className="page-hero"><p className="eyebrow">Store management</p><h1>Welcome, {admin.fullName}</h1><p>Your Mobolaji Threads administration workspace.</p></section><section className="content-section container"><div className="grid gap-4 md:grid-cols-2"><Link className="border border-[#e7e2d8] bg-[#fffefa] p-7 hover:border-[#a77a43]" href="/admin/products"><p className="eyebrow">Catalogue</p><h2 className="mt-2 font-serif text-3xl">Products & collections</h2><p className="mt-3 text-sm text-[#77736b]">Create categories, add ready-to-wear products and maintain variant stock.</p><span className="mt-5 inline-block text-xs uppercase tracking-widest underline">Manage catalogue</span></Link><div className="border border-[#e7e2d8] bg-[#fffefa] p-7"><p className="eyebrow">Next milestones</p><h2 className="mt-2 font-serif text-3xl">Orders & tailoring</h2><p className="mt-3 text-sm text-[#77736b]">Order processing, custom tailoring requests, payments and reports will be connected in subsequent stages.</p></div></div><div className="mt-8 flex items-center justify-between"><Link className="text-sm underline" href="/">Return to website</Link><SignOutButton /></div></section></>;
}
