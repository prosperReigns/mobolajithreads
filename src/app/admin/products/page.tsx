import { requireAdmin } from "@/lib/auth/current-user";
import { ProductManager } from "@/components/admin/product-manager";
export const metadata = { title: "Products · Administration" };
export default async function AdminProductsPage() {
  await requireAdmin();
  return <><section className="page-hero"><p className="eyebrow">Store management</p><h1>Products & collections</h1><p>Create categories and manage the ready-to-wear catalogue.</p></section><section className="content-section container"><ProductManager /></section></>;
}
