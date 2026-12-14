import Link from "next/link";
import { prisma } from "@/lib/prisma";
export const metadata = { title: "Shop" };
export const dynamic = "force-dynamic";

const naira = (value: { toString(): string }) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(value));

export default async function ShopPage() {
  let categories: { id: string; name: string; slug: string; description: string | null }[] = [];
  let products: {
    id: string; name: string; slug: string; basePrice: { toString(): string };
    category: { name: string; slug: string };
    images: { url: string; altText: string | null }[];
    variants: { stockQuantity: number; priceOverride: { toString(): string } | null }[];
  }[] = [];
  let unavailable = false;
  try {
    [categories, products] = await Promise.all([
      prisma.productCategory.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, slug: true, description: true },
      }),
      prisma.product.findMany({
        where: { status: "PUBLISHED" },
        include: {
          category: { select: { name: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true, altText: true } },
          variants: { where: { isActive: true }, select: { stockQuantity: true, priceOverride: true } },
        },
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      }),
    ]);
  } catch {
    unavailable = true;
  }

  return (
    <>
      <section className="page-hero"><p className="eyebrow">The collection</p><h1>Shop Mobolaji Threads</h1><p>Explore considered menswear across traditional, formal and everyday styles.</p></section>
      <section className="content-section container">
        <div className="section-heading"><div><p className="eyebrow">Browse by style</p><h2>Collections</h2></div></div>
        {categories.length ? <div className="category-grid">{categories.map(category => <Link className="category-tile" href={`/shop?category=${category.slug}`} key={category.id}><span>Explore</span><h3>{category.name}</h3></Link>)}</div> : <p className="product-empty">New collections are being prepared. Please check back soon.</p>}
        <div className="section-heading" style={{ marginTop: 55 }}><div><p className="eyebrow">Available now</p><h2>Ready-to-wear</h2></div></div>
        {products.length ? <div className="product-grid">{products.map(product => {
          const prices = product.variants.map(variant => variant.priceOverride ? Number(variant.priceOverride) : Number(product.basePrice));
          const price = prices.length ? Math.min(...prices) : Number(product.basePrice);
          const stock = product.variants.reduce((total, variant) => total + variant.stockQuantity, 0);
          return <article key={product.id}>
            <Link className="product-art" href={`/product/${product.slug}`} aria-label={`View ${product.name}`}>
              {product.images[0] ? <img src={product.images[0].url} alt={product.images[0].altText ?? product.name} className="h-full w-full object-cover" /> : <span className="art-monogram">MT</span>}
            </Link>
            <div className="product-meta"><div><p className="product-category">{product.category.name}</p><h3>{product.name}</h3><p className="product-category">{stock > 0 ? "In stock" : "Currently unavailable"}</p></div><p className="product-price">{naira(price)}</p></div>
          </article>;
        })}</div> : <p className="product-empty">{unavailable ? "The live catalogue is not connected yet. Please try again shortly." : "Our first ready-to-wear pieces are being prepared. Contact us for bespoke orders in the meantime."}</p>}
      </section>
    </>
  );
}
