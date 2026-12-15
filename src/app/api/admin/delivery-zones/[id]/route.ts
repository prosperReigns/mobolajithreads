import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
type Context={params:Promise<{id:string}>};
const schema=z.object({
 name:z.string().trim().min(2).max(100).optional(),
 fulfilmentType:z.enum(["LOCAL_DELIVERY","LAGOS_DELIVERY","NATIONWIDE_DELIVERY"]).optional(),
 state:z.string().trim().max(80).nullable().optional(),
 lgas:z.array(z.string().trim().min(2).max(100)).max(100).optional(),
 fee:z.number().finite().min(0).max(10000000).optional(),
 isActive:z.boolean().optional(),
}).refine(value=>Object.keys(value).length>0);
export async function PATCH(request:Request,context:Context){
 const user=await getCurrentUser();
 if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Enter valid delivery zone details."},{status:400});
 const {id}=await context.params;const data=parsed.data;
 if(data.fulfilmentType==="NATIONWIDE_DELIVERY"&&data.state)return NextResponse.json({error:"Nationwide zones should not be restricted to one state."},{status:400});
 try{return NextResponse.json({zone:await prisma.deliveryZone.update({where:{id},data})});}
 catch{return NextResponse.json({error:"Delivery zone not found."},{status:404});}
}
