import { requireAdmin } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { ProductManager } from "@/components/admin/product-manager";
export const metadata = { title: "Products · Administration" };
export const dynamic = "force-dynamic";
export default async function AdminProductsPage() {
  await requireAdmin();
  const [categories, products] = await Promise.all([
    prisma.productCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, slug: true, isActive: true, sortOrder: true } }),
    prisma.product.findMany({
      include: {
        category: { select: { name: true } },
        variants: { orderBy: [{ size: "asc" }, { colour: "asc" }], select: { id: true, sku: true, size: true, colour: true, priceOverride: true, stockQuantity: true, isActive: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], select: { id: true, url: true, altText: true, isPrimary: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
  ]);
  return <><section className="page-hero"><p className="eyebrow">Store management</p><h1>Products & collections</h1><p>Create categories and manage the ready-to-wear catalogue.</p></section><section className="content-section container"><ProductManager initialCategories={categories} initialProducts={products.map(product => ({ ...product, basePrice: product.basePrice.toString(), compareAtPrice: product.compareAtPrice?.toString() ?? null, variants: product.variants.map(variant => ({ ...variant, priceOverride: variant.priceOverride?.toString() ?? null })) }))} /></section></>;
}
