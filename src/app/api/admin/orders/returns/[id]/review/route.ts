import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
type Context={params:Promise<{id:string}>};
const schema=z.object({decision:z.enum(["APPROVE","REJECT","RECEIVED","COMPLETE"]),adminNote:z.string().trim().max(1500).optional().default("")});
const transitions:Record<string,string[]>={PENDING:["APPROVED","REJECTED"],APPROVED:["RECEIVED"],RECEIVED:["COMPLETED"]};
export async function POST(request:Request,context:Context){
 const admin=await getCurrentUser();if(!admin||admin.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const {id}=await context.params;const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Choose a valid return workflow action."},{status:400});
 const statusMap={APPROVE:"APPROVED",REJECT:"REJECTED",RECEIVED:"RECEIVED",COMPLETE:"COMPLETED"} as const;
 try{
  const result=await prisma.$transaction(async tx=>{
   const item=await tx.orderReturn.findUnique({where:{id},include:{order:true}});
   if(!item)return {error:"NOT_FOUND"} as const;
   const next=statusMap[parsed.data.decision];
   if(!transitions[item.status]?.includes(next))return {error:"INVALID_TRANSITION"} as const;
   const updated=await tx.orderReturn.update({where:{id},data:{status:next,reviewedById:admin.id,reviewedAt:new Date(),adminNote:parsed.data.adminNote||null}});
   const note=parsed.data.adminNote ? " Shop note: "+parsed.data.adminNote : "";
   await tx.notification.create({data:{userId:item.customerId,title:"Return or exchange update",message:"Your "+item.type.toLowerCase()+" request for order "+item.order.orderNumber+" is now "+next.toLowerCase()+"."+note,link:"/account/orders/"+item.orderId}});
   return {returnRequest:updated};
  });
  if("error" in result){const code=result.error??"UNKNOWN";return NextResponse.json({error:code==="NOT_FOUND"?"Return request not found.":"That return workflow action is not available at this stage."},{status:code==="NOT_FOUND"?404:409});}
  return NextResponse.json({returnRequest:result.returnRequest,message:"Return request updated."});
 }catch{return NextResponse.json({error:"Could not update the return request."},{status:500});}
}
