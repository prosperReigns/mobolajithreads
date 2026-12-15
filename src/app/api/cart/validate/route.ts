import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
export const dynamic="force-dynamic";
const schema=z.object({items:z.array(z.object({variantId:z.string().min(1),quantity:z.number().int().min(1).max(20)})).max(50)});
export async function POST(request:Request){
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Shopping bag details are invalid."},{status:400});
 const quantities=new Map<string,number>();
 for(const item of parsed.data.items)quantities.set(item.variantId,(quantities.get(item.variantId)??0)+item.quantity);
 if([...quantities.values()].some(quantity=>quantity>20))return NextResponse.json({error:"A maximum of 20 units per option can be ordered."},{status:400});
 if(!quantities.size)return NextResponse.json({items:[],unavailable:[],adjusted:[]});
 const variants=await prisma.productVariant.findMany({
  where:{id:{in:[...quantities.keys()]},isActive:true,product:{status:"PUBLISHED"}},
  include:{product:{select:{id:true,name:true,slug:true,basePrice:true,images:{where:{isPrimary:true},take:1,select:{url:true}}}}}
 });
 const found=new Map(variants.map(variant=>[variant.id,variant]));
 const items=[];const unavailable=[];const adjusted=[];
 for(const [variantId,requested] of quantities){
  const variant=found.get(variantId);
  if(!variant||variant.stockQuantity<1){unavailable.push({variantId,reason:variant?"Out of stock":"No longer available"});continue;}
  const quantity=Math.min(requested,variant.stockQuantity);
  if(quantity!==requested)adjusted.push({variantId,requested,available:variant.stockQuantity,quantity});
  items.push({productId:variant.productId,variantId:variant.id,slug:variant.product.slug,name:variant.product.name,sku:variant.sku,size:variant.size,colour:variant.colour,unitPrice:Number(variant.priceOverride??variant.product.basePrice),stockQuantity:variant.stockQuantity,quantity,imageUrl:variant.product.images[0]?.url??null});
 }
 return NextResponse.json({items,unavailable,adjusted});
}
