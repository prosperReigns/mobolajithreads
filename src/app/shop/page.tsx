import Link from "next/link";
import { prisma } from "@/lib/prisma";
export const metadata={title:"Shop"};
export const dynamic="force-dynamic";
type Props={searchParams:Promise<{category?:string;q?:string;sort?:string;availability?:string;page?:string}>};
const naira=(value:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);
function href(params:Record<string,string|undefined>,patch:Record<string,string|undefined>){const next={...params,...patch};const query=new URLSearchParams();for(const [key,value] of Object.entries(next))if(value)query.set(key,value);return "/shop"+(query.size?"?"+query.toString():"");}
export default async function ShopPage({searchParams}:Props){
 const params=await searchParams,selectedCategory=params.category?.trim(),search=params.q?.trim()??"",sort=["newest","price-asc","price-desc","name"].includes(params.sort??"")?params.sort!:"newest",availability=params.availability==="in-stock"?"in-stock":"all";
 let requestedPage=Math.max(1,Number.parseInt(params.page??"1",10)||1);const pageSize=12;
 let categories:{id:string;name:string;slug:string;description:string|null;parentId:string|null}[]=[];
 let products:{id:string;name:string;slug:string;basePrice:{toString():string};compareAtPrice:{toString():string}|null;category:{name:string;slug:string};images:{url:string;altText:string|null}[];variants:{stockQuantity:number;priceOverride:{toString():string}|null}[]}[]=[];
 let total=0,unavailable=false;
 try{
  categories=await prisma.productCategory.findMany({where:{isActive:true},orderBy:[{sortOrder:"asc"},{name:"asc"}],select:{id:true,name:true,slug:true,description:true,parentId:true}});
  const where={status:"PUBLISHED" as const,...(selectedCategory?{category:{slug:selectedCategory,isActive:true}}:{}),...(search?{OR:[{name:{contains:search}},{description:{contains:search}}]}:{}),...(availability==="in-stock"?{variants:{some:{isActive:true,stockQuantity:{gt:0}}}}:{})};
  total=await prisma.product.count({where});
  const orderBy=sort==="price-asc"?[{basePrice:"asc" as const},{name:"asc" as const}]:sort==="price-desc"?[{basePrice:"desc" as const},{name:"asc" as const}]:sort==="name"?[{name:"asc" as const}]:[{isFeatured:"desc" as const},{createdAt:"desc" as const}];
  const page=Math.min(requestedPage,Math.max(1,Math.ceil(total/pageSize)));
  products=await prisma.product.findMany({where,include:{category:{select:{name:true,slug:true}},images:{orderBy:[{isPrimary:"desc"},{sortOrder:"asc"}],take:1,select:{url:true,altText:true}},variants:{where:{isActive:true},select:{stockQuantity:true,priceOverride:true}}},orderBy,skip:(page-1)*pageSize,take:pageSize});
  if(page!==requestedPage)requestedPage=page;
 }catch{unavailable=true;}
 const pageCount=Math.max(1,Math.ceil(total/pageSize));
 const queryParams={category:selectedCategory,q:search||undefined,sort:sort!=="newest"?sort:undefined,availability:availability!=="all"?availability:undefined};
 return <><section className="page-hero"><p className="eyebrow">The collection</p><h1>Shop Mobolaji Threads</h1><p>Explore considered menswear across traditional, formal and everyday styles.</p></section><section className="content-section container">
  <div className="section-heading"><div><p className="eyebrow">Browse by style</p><h2>Collections</h2></div></div>
  <div className="flex flex-wrap gap-2"><Link className={`border px-4 py-2 text-xs uppercase tracking-wider ${!selectedCategory?"border-[#a77a43] bg-[#eee9df]":"border-[#d8d0c3]"}`} href={href(queryParams,{category:undefined,page:undefined})}>All collections</Link>{categories.map(category=><Link key={category.id} className={`border px-4 py-2 text-xs uppercase tracking-wider ${selectedCategory===category.slug?"border-[#a77a43] bg-[#eee9df]":"border-[#d8d0c3]"}`} href={href(queryParams,{category:category.slug,page:undefined})}>{category.name}</Link>)}</div>
  <form action="/shop" className="mt-8 grid gap-3 border border-[#e7e2d8] bg-[#fffefa] p-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]">
   <label className="text-xs uppercase tracking-wider">Search<input name="q" defaultValue={search} placeholder="Search ready-to-wear pieces" className="mt-2 w-full border border-[#d8d0c3] bg-white px-3 py-3 text-sm"/></label>
   <label className="text-xs uppercase tracking-wider">Sort by<select name="sort" defaultValue={sort} className="mt-2 w-full border border-[#d8d0c3] bg-white px-3 py-3 text-sm"><option value="newest">Featured & newest</option><option value="price-asc">Base price: low to high</option><option value="price-desc">Base price: high to low</option><option value="name">Name: A to Z</option></select></label>
   <label className="text-xs uppercase tracking-wider">Availability<select name="availability" defaultValue={availability} className="mt-2 w-full border border-[#d8d0c3] bg-white px-3 py-3 text-sm"><option value="all">All products</option><option value="in-stock">In stock only</option></select></label>
   {selectedCategory&&<input type="hidden" name="category" value={selectedCategory}/>}<button className="button self-end">Apply filters</button>
  </form>
  <div className="section-heading" style={{marginTop:45}}><div><p className="eyebrow">Ready-to-wear</p><h2>{selectedCategory?categories.find(c=>c.slug===selectedCategory)?.name??"Shop collection":"Discover the collection"}</h2></div><p className="text-sm text-[#77736b]">{total} {total===1?"piece":"pieces"}</p></div>
  {products.length?<div className="product-grid">{products.map(product=>{const prices=product.variants.filter(v=>v.stockQuantity>0).map(v=>v.priceOverride?Number(v.priceOverride):Number(product.basePrice));const price=prices.length?Math.min(...prices):Number(product.basePrice);const hasPriceRange=prices.some(value=>value!==price);const stock=product.variants.reduce((sum,v)=>sum+v.stockQuantity,0);return <article key={product.id}><Link className="product-art" href={`/product/${product.slug}`} aria-label={`View ${product.name}`}>{product.images[0]?<img src={product.images[0].url} alt={product.images[0].altText??product.name} className="h-full w-full object-cover"/>:<span className="art-monogram">MT</span>}</Link><div className="product-meta"><div><p className="product-category">{product.category.name}</p><h3>{product.name}</h3><p className="product-category">{stock>0?"Available now":"Currently unavailable"}</p></div><p className="product-price">{hasPriceRange?"From ":""}{naira(price)}</p></div>{product.compareAtPrice&&Number(product.compareAtPrice)>price&&<p className="mt-1 text-xs text-[#77736b] line-through">{naira(Number(product.compareAtPrice))}</p>}</article>;})}</div>:<div className="product-empty">{unavailable?"The live catalogue is temporarily unavailable. Please try again shortly.":"No matching ready-to-wear pieces were found. Try another filter or explore our bespoke tailoring service."}{!unavailable&&<p className="mt-3"><Link className="underline" href="/custom-tailoring">Discuss a custom piece</Link></p>}</div>}
  {total>pageSize&&<nav aria-label="Product pages" className="mt-10 flex items-center justify-center gap-4 text-sm"><Link aria-disabled={requestedPage<=1} className={requestedPage<=1?"pointer-events-none opacity-40 underline":"underline"} href={href(queryParams,{page:String(requestedPage-1)})}>← Previous</Link><span>Page {requestedPage} of {pageCount}</span><Link aria-disabled={requestedPage>=pageCount} className={requestedPage>=pageCount?"pointer-events-none opacity-40 underline":"underline"} href={href(queryParams,{page:String(requestedPage+1)})}>Next →</Link></nav>}
 </section></>;
}
