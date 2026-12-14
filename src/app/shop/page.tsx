import Link from "next/link";
import { prisma } from "@/lib/prisma";
export const metadata={title:"Shop"};
export const dynamic="force-dynamic";
type Props={searchParams:Promise<{category?:string;q?:string}>};
const naira=(value:{toString():string})=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(value));
export default async function ShopPage({searchParams}:Props){
  const params=await searchParams,selectedCategory=params.category,search=params.q?.trim();
  let categories:{id:string;name:string;slug:string;description:string|null}[]=[];
  let products:{id:string;name:string;slug:string;basePrice:{toString():string};category:{name:string;slug:string};images:{url:string;altText:string|null}[];variants:{stockQuantity:number;priceOverride:{toString():string}|null}[]}[]=[];
  let unavailable=false;
  try{
    [categories,products]=await Promise.all([
      prisma.productCategory.findMany({where:{isActive:true},orderBy:[{sortOrder:"asc"},{name:"asc"}],select:{id:true,name:true,slug:true,description:true}}),
      prisma.product.findMany({where:{status:"PUBLISHED",...(selectedCategory?{category:{slug:selectedCategory,isActive:true}}:{}),...(search?{OR:[{name:{contains:search}},{description:{contains:search}}]}:{})},include:{category:{select:{name:true,slug:true}},images:{orderBy:[{isPrimary:"desc"},{sortOrder:"asc"}],take:1,select:{url:true,altText:true}},variants:{where:{isActive:true},select:{stockQuantity:true,priceOverride:true}}},orderBy:[{isFeatured:"desc"},{createdAt:"desc"}]})
    ]);
  }catch{unavailable=true;}
  return <><section className="page-hero"><p className="eyebrow">The collection</p><h1>Shop Mobolaji Threads</h1><p>Explore considered menswear across traditional, formal and everyday styles.</p></section><section className="content-section container">
    <div className="section-heading"><div><p className="eyebrow">Browse by style</p><h2>Collections</h2></div></div>
    <div className="flex flex-wrap gap-2">{categories.map(category=><Link key={category.id} className={`border px-4 py-2 text-xs uppercase tracking-wider ${selectedCategory===category.slug?"border-[#a77a43] bg-[#eee9df]":"border-[#d8d0c3]"}`} href={selectedCategory===category.slug?"/shop":`/shop?category=${category.slug}`}>{category.name}</Link>)}</div>
    <form action="/shop" className="mt-8 flex max-w-xl gap-2"><input name="q" defaultValue={search} placeholder="Search ready-to-wear pieces" className="min-w-0 flex-1 border border-[#d8d0c3] bg-[#fffefa] px-4 py-3 text-sm"/>{selectedCategory&&<input type="hidden" name="category" value={selectedCategory}/>}<button className="button">Search</button></form>
    <div className="section-heading" style={{marginTop:55}}><div><p className="eyebrow">Available now</p><h2>{selectedCategory?categories.find(c=>c.slug===selectedCategory)?.name??"Ready-to-wear":"Ready-to-wear"}</h2></div></div>
    {products.length?<div className="product-grid">{products.map(product=>{const prices=product.variants.map(v=>v.priceOverride?Number(v.priceOverride):Number(product.basePrice));const price=prices.length?Math.min(...prices):Number(product.basePrice);const stock=product.variants.reduce((sum,v)=>sum+v.stockQuantity,0);return <article key={product.id}><Link className="product-art" href={`/product/${product.slug}`} aria-label={`View ${product.name}`}>{product.images[0]?<img src={product.images[0].url} alt={product.images[0].altText??product.name} className="h-full w-full object-cover"/>:<span className="art-monogram">MT</span>}</Link><div className="product-meta"><div><p className="product-category">{product.category.name}</p><h3>{product.name}</h3><p className="product-category">{stock>0?"In stock":"Currently unavailable"}</p></div><p className="product-price">{naira(price)}</p></div></article>;})}</div>:<p className="product-empty">{unavailable?"The live catalogue is not connected yet. Please try again shortly.":"No matching ready-to-wear products are available yet. Contact us for bespoke orders."}</p>}
  </section></>;
}
