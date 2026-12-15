import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { AddToCart } from "@/components/cart/add-to-cart";
import { WishlistToggle } from "@/components/wishlist-toggle";
import { ProductReviewForm } from "@/components/product-review-form";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
 const {slug}=await params;const product=await prisma.product.findFirst({where:{slug,status:"PUBLISHED"},select:{name:true,description:true}});
 return {title:product?.name??"Product",description:product?.description??undefined};
}
export default async function ProductPage({params}:Props){
 const {slug}=await params;
 const [product,user]=await Promise.all([
  prisma.product.findFirst({where:{slug,status:"PUBLISHED"},include:{category:{select:{name:true,slug:true}},images:{orderBy:[{isPrimary:"desc"},{sortOrder:"asc"}]},variants:{where:{isActive:true},orderBy:[{size:"asc"},{colour:"asc"}]}}}),
  getCurrentUser(),
 ]);
 if(!product)notFound();
 const variants=product.variants.map(v=>({id:v.id,sku:v.sku,size:v.size,colour:v.colour,price:Number(v.priceOverride??product.basePrice),stockQuantity:v.stockQuantity}));
 const prices=variants.filter(v=>v.stockQuantity>0).map(v=>v.price);
 const lowest=prices.length?Math.min(...prices):Number(product.basePrice);
 const highest=prices.length?Math.max(...prices):lowest;
 const [reviews,eligibleOrders]=await Promise.all([
  prisma.productReview.findMany({where:{productId:product.id,isApproved:true},select:{id:true,rating:true,title:true,comment:true,createdAt:true,user:{select:{fullName:true}}},orderBy:{createdAt:"desc"},take:30}),
  user?prisma.order.findMany({where:{customerId:user.id,status:"COMPLETED",items:{some:{productId:product.id}},reviews:{none:{productId:product.id,userId:user.id}}},select:{id:true,orderNumber:true},orderBy:{completedAt:"desc"},take:20}):Promise.resolve([]),
 ]);
 const average=reviews.length?reviews.reduce((sum,r)=>sum+r.rating,0)/reviews.length:0;
 const money=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(n);
 return <><section className="page-hero"><p className="eyebrow">{product.category.name}</p><h1>{product.name}</h1><p>{product.description??"Thoughtfully made menswear from Mobolaji Threads."}</p></section><section className="content-section container"><div className="grid gap-10 md:grid-cols-2"><div className="grid grid-cols-2 gap-3">{product.images.length?product.images.map(image=><img key={image.id} src={image.url} alt={image.altText??product.name} className="aspect-[3/4] w-full object-cover"/>):<div className="product-art col-span-2"><span className="art-monogram">MT</span></div>}</div><div><p className="eyebrow">Mobolaji Threads · Ready to wear</p><h2 className="mt-3 font-serif text-4xl">{product.name}</h2><p className="mt-5 text-2xl font-semibold">{lowest!==highest?"From ":""}{money(lowest)}</p>{product.compareAtPrice&&Number(product.compareAtPrice)>lowest&&<p className="mt-1 text-sm text-[#77736b] line-through">{money(Number(product.compareAtPrice))}</p>}<p className="mt-5 whitespace-pre-line text-[#77736b]">{product.description}</p><h3 className="mt-8 font-semibold">Available options</h3><AddToCart product={{id:product.id,name:product.name,slug:product.slug,imageUrl:product.images[0]?.url??null}} variants={variants}/><p className="mt-6 text-sm text-[#77736b]">Choose the exact size and colour combination before adding this piece to your bag. Stock and final pricing are checked again when you place your order.</p><WishlistToggle productId={product.id}/></div></div><section className="mt-14 border-t border-[#e7e2d8] pt-10"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Customer experiences</p><h2 className="font-serif text-3xl">Reviews & ratings</h2></div><p className="text-sm text-[#77736b]">{reviews.length?average.toFixed(1)+" out of 5 · "+reviews.length+" verified review(s)":"No published reviews yet"}</p></div><div className="mt-6 grid gap-4 md:grid-cols-2">{reviews.map(review=><article key={review.id} className="border border-[#e7e2d8] bg-[#fffefa] p-5"><p className="text-sm text-[#a77a43]">{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</p><h3 className="mt-2 font-serif text-xl">{review.title??"Verified purchase"}</h3><p className="mt-2 text-sm text-[#77736b]">{review.comment??"No written comment."}</p><p className="mt-3 text-xs text-[#77736b]">{review.user.fullName} · {review.createdAt.toLocaleDateString("en-NG")}</p></article>)}</div>{!reviews.length&&<p className="mt-5 text-sm text-[#77736b]">Be the first customer to share an experience with this piece.</p>}{user&&eligibleOrders.length>0&&<ProductReviewForm productId={product.id} orders={eligibleOrders}/ >}{user&&!eligibleOrders.length&&<p className="mt-5 text-xs text-[#77736b]">After completing a purchase of this product, you can submit a verified review here.</p>}{!user&&<p className="mt-5 text-xs text-[#77736b]">Sign in after completing a purchase to leave a verified review.</p>}</section></section></>;
}
