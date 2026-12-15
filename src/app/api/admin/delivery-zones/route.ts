import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
const createSchema=z.object({
 name:z.string().trim().min(2).max(100),
 fulfilmentType:z.enum(["LOCAL_DELIVERY","LAGOS_DELIVERY","NATIONWIDE_DELIVERY"]),
 state:z.string().trim().max(80).optional().nullable(),
 lgas:z.array(z.string().trim().min(2).max(100)).max(100).default([]),
 fee:z.number().finite().min(0).max(10000000),
});
export async function GET(){
 const user=await getCurrentUser();
 if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const zones=await prisma.deliveryZone.findMany({orderBy:[{fulfilmentType:"asc"},{name:"asc"}]});
 return NextResponse.json({zones});
}
export async function POST(request:Request){
 const user=await getCurrentUser();
 if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const parsed=createSchema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Enter a valid zone name, delivery type and fee."},{status:400});
 const data=parsed.data;
 if(data.fulfilmentType==="NATIONWIDE_DELIVERY"&&data.state)return NextResponse.json({error:"Nationwide zones should not be restricted to one state."},{status:400});
 try{
  const zone=await prisma.deliveryZone.create({data:{name:data.name,fulfilmentType:data.fulfilmentType,state:data.state||null,...(data.lgas.length?{lgas:data.lgas}:{}),fee:data.fee}});
  return NextResponse.json({zone},{status:201});
 }catch{return NextResponse.json({error:"The delivery zone could not be created."},{status:500});}
}
