import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
type Context={params:Promise<{id:string}>};
const schema=z.object({isActive:z.boolean()});
export async function PATCH(request:Request,context:Context){
 const user=await getCurrentUser();
 if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Invalid delivery zone status."},{status:400});
 const {id}=await context.params;
 try{return NextResponse.json({zone:await prisma.deliveryZone.update({where:{id},data:parsed.data})});}
 catch{return NextResponse.json({error:"Delivery zone not found."},{status:404});}
}
