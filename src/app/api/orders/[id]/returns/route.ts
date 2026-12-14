import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
type Context={params:Promise<{id:string}>};
const schema=z.object({type:z.enum(["RETURN","EXCHANGE"]),reason:z.string().trim().min(10).max(1500),conditionConfirmed:z.literal(true)});
export async function POST(request:Request,context:Context){
 const customer=await getCurrentUser();if(!customer||customer.role!=="CUSTOMER")return NextResponse.json({error:"Sign in to continue."},{status:401});
 const {id}=await context.params;const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Choose return or exchange, explain the reason and confirm the garment condition."},{status:400});
 try{
  const result=await prisma.$transaction(async tx=>{
   const order=await tx.order.findFirst({where:{id,customerId:customer.id},include:{delivery:true,items:true}});
   if(!order)return {error:"NOT_FOUND"} as const;
   if(order.status!=="COMPLETED")return {error:"NOT_DELIVERED"} as const;
   const completedAt=order.delivery?.deliveredAt??order.completedAt;
   if(!completedAt)return {error:"NO_DELIVERY_DATE"} as const;
   const deadline=new Date(completedAt.getTime()+72*60*60*1000);
   if(Date.now()>deadline.getTime())return {error:"WINDOW_CLOSED"} as const;
   const existing=await tx.orderReturn.findFirst({where:{orderId:id,status:{in:["PENDING","APPROVED","RECEIVED","COMPLETED"]}}});
   if(existing)return {error:"ALREADY_REQUESTED"} as const;
   const returnRequest=await tx.orderReturn.create({data:{orderId:id,customerId:customer.id,type:parsed.data.type,reason:parsed.data.reason,conditionConfirmed:true}});
   const admin=await tx.user.findFirst({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true}});
   if(admin)await tx.notification.create({data:{userId:admin.id,title:"Return or exchange requested",message:`A customer requested a ${parsed.data.type.toLowerCase()} for order ${order.orderNumber}.`,link:`/admin/orders/${order.id}`}});
   return {returnRequest,deadline};
  });
  if("error" in result){
   const messages:Record<string,string>={NOT_FOUND:"Order not found.",NOT_DELIVERED:"A return or exchange can only be requested after the order is completed and delivered or collected.",NO_DELIVERY_DATE:"The delivery or collection date is not recorded. Please contact the shop.",WINDOW_CLOSED:"The 72-hour return and exchange window has expired.",ALREADY_REQUESTED:"There is already an active return or exchange request for this order."};
   const code=result.error??"UNKNOWN";return NextResponse.json({error:messages[code]??"Could not submit the request."},{status:code==="NOT_FOUND"?404:409});
  }
  return NextResponse.json({...result,message:"Your request has been submitted for administrator review. Keep the item in its original condition until the shop responds."},{status:201});
 }catch{return NextResponse.json({error:"Could not submit the return or exchange request."},{status:500});}
}
