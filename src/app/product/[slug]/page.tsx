import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const money = (value: { toString(): string }) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(value));
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({ where: { slug, status: "PUBLISHED" }, select: { name: true, description: true } });
  return { title: product?.name ?? "Product", description: product?.description ?? undefined };
}
export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: {
      category: { select: { name: true, slug: true } },
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      variants: { where: { isActive: true }, orderBy: [{ size: "asc" }, { colour: "asc" }] },
    },
  });
  if (!product) notFound();
  const available = product.variants.filter(variant => variant.stockQuantity > 0);
  return <><section className="page-hero"><p className="eyebrow">{product.category.name}</p><h1>{product.name}</h1><p>{product.description ?? "Thoughtfully made menswear from Mobolaji Threads."}</p></section><section className="content-section container"><div className="grid gap-10 md:grid-cols-2">
    <div className="grid grid-cols-2 gap-3">{product.images.length ? product.images.map(image => <img key={image.id} src={image.url} alt={image.altText ?? product.name} className="aspect-[3/4] w-full object-cover" />) : <div className="product-art col-span-2"><span className="art-monogram">MT</span></div>}</div>
    <div><p className="eyebrow">Mobolaji Threads · Ready to wear</p><h2 className="mt-3 font-serif text-4xl">{product.name}</h2><p className="mt-5 text-2xl font-semibold">{money(product.basePrice)}</p><p className="mt-5 whitespace-pre-line text-[#77736b]">{product.description}</p>
      <h3 className="mt-8 font-semibold">Available options</h3>
      {product.variants.length ? <div className="mt-3 space-y-3">{product.variants.map(variant => <div key={variant.id} className="flex items-center justify-between border-b border-[#e7e2d8] py-3 text-sm"><span>{[variant.size,variant.colour].filter(Boolean).join(" · ") || "Standard"} <span className="text-[#77736b]">({variant.sku})</span></span><span>{variant.stockQuantity > 0 ? `${variant.stockQuantity} available` : "Out of stock"}</span><strong>{money(variant.priceOverride ?? product.basePrice)}</strong></div>)}</div> : <p className="mt-3 text-sm text-[#77736b]">Contact us to confirm available options.</p>}
      <p className="mt-8 text-sm text-[#77736b]">To place an order, contact our team and quote this product name. Online cart and checkout are part of the next commerce milestone.</p><a className="button mt-5" href="/contact">Enquire about this piece</a>
    </div></div></section></>;
}
