import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AddToCart } from "@/components/cart/add-to-cart";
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
  const variants = product.variants.map(variant => ({
    id: variant.id, sku: variant.sku, size: variant.size, colour: variant.colour,
    price: Number(variant.priceOverride ?? product.basePrice), stockQuantity: variant.stockQuantity,
  }));
  const variantPrices = variants.map(variant => variant.price);
  const lowestPrice = variantPrices.length ? Math.min(...variantPrices) : Number(product.basePrice);
  const highestPrice = variantPrices.length ? Math.max(...variantPrices) : lowestPrice;
  const money = (value:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);
  return <><section className="page-hero"><p className="eyebrow">{product.category.name}</p><h1>{product.name}</h1><p>{product.description ?? "Thoughtfully made menswear from Mobolaji Threads."}</p></section><section className="content-section container"><div className="grid gap-10 md:grid-cols-2">
    <div className="grid grid-cols-2 gap-3">{product.images.length ? product.images.map(image => <img key={image.id} src={image.url} alt={image.altText ?? product.name} className="aspect-[3/4] w-full object-cover" />) : <div className="product-art col-span-2"><span className="art-monogram">MT</span></div>}</div>
    <div><p className="eyebrow">Mobolaji Threads · Ready to wear</p><h2 className="mt-3 font-serif text-4xl">{product.name}</h2><p className="mt-5 text-2xl font-semibold">{lowestPrice!==highestPrice?"From ":""}{money(lowestPrice)}</p>{product.compareAtPrice&&Number(product.compareAtPrice)>lowestPrice&&<p className="mt-1 text-sm text-[#77736b] line-through">{money(Number(product.compareAtPrice))}</p>}<p className="mt-5 whitespace-pre-line text-[#77736b]">{product.description}</p>
      <h3 className="mt-8 font-semibold">Available options</h3>
      <AddToCart product={{ id: product.id, name: product.name, slug: product.slug, imageUrl: product.images[0]?.url ?? null }} variants={variants} />
      <p className="mt-6 text-sm text-[#77736b]">Choose the exact size and colour combination before adding this piece to your bag. Stock and final pricing are checked again when you place your order.</p>
    </div></div></section></>;
}
