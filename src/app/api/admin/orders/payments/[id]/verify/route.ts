import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
type Context={params:Promise<{id:string}>};
export async function POST(request:Request,context:Context){
 const admin=await getCurrentUser();if(!admin||admin.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const {id}=await context.params;const body=await request.json().catch(()=>null) as {decision?:unknown}|null;
 if(body?.decision!=="CONFIRM"&&body?.decision!=="REJECT")return NextResponse.json({error:"Choose confirm or reject."},{status:400});
 try{
  const result=await prisma.$transaction(async tx=>{
   const payment=await tx.payment.findUnique({where:{id},include:{order:{include:{reservations:true}}}});
   if(!payment||!payment.order)return {error:"NOT_FOUND"} as const;
   if(payment.status!=="REQUIRES_VERIFICATION")return {error:"REVIEWED"} as const;
   const order=payment.order;
   if(body.decision==="CONFIRM"){
    const pending=await tx.payment.findFirst({where:{orderId:order.id,status:"REQUIRES_VERIFICATION",id:{not:id}},select:{id:true}});
    if(pending)return {error:"OTHER_PENDING"} as const;
    if(Number(order.amountPaid)+Number(payment.amount)>Number(order.total)+0.001)return {error:"OVERPAYMENT"} as const;
    const fullyPaid=Number(order.amountPaid)+Number(payment.amount)+0.001>=Number(order.total);
    if(fullyPaid&&order.status==="PENDING_PAYMENT"&&(!order.reservations.length||order.reservations.some(r=>r.status!=="ACTIVE"||r.expiresAt<=new Date())))return {error:"RESERVATION_EXPIRED"} as const;
   }
   const changed=await tx.payment.updateMany({where:{id,status:"REQUIRES_VERIFICATION"},data:{status:body.decision==="CONFIRM"?"SUCCESS":"FAILED",verifiedById:admin.id,verifiedAt:new Date(),paidAt:body.decision==="CONFIRM"?new Date():null}});
   if(changed.count!==1)return {error:"REVIEWED"} as const;
   let orderStatus=order.status;
   if(body.decision==="CONFIRM"){
    const paid=Number(order.amountPaid)+Number(payment.amount);
    const fullyPaid=paid+0.001>=Number(order.total);
    if(fullyPaid&&order.status==="PENDING_PAYMENT"){
     await tx.inventoryReservation.updateMany({where:{orderId:order.id,status:"ACTIVE"},data:{status:"CONSUMED",consumedAt:new Date()}});
     orderStatus="CONFIRMED";
    }
    await tx.order.update({where:{id:order.id},data:{amountPaid:paid,...(orderStatus!==order.status?{status:"CONFIRMED" as const}:{})}});
   }
   await tx.notification.create({data:{userId:order.customerId,title:body.decision==="CONFIRM"?"Order payment confirmed":"Order payment could not be verified",message:body.decision==="CONFIRM"?"Your bank transfer for order "+order.orderNumber+" has been confirmed.":"We could not verify the transfer for order "+order.orderNumber+". Please contact Mobolaji Threads.",link:"/account/orders/"+order.id}});
   return {success:true,orderStatus};
  });
  if("error" in result){
   const messages:Record<string,string>={NOT_FOUND:"Payment record not found.",REVIEWED:"This payment has already been reviewed.",OTHER_PENDING:"Review the other pending transfer before confirming this one.",OVERPAYMENT:"This confirmation would exceed the outstanding order balance.",RESERVATION_EXPIRED:"The stock reservation has expired. Do not confirm this payment; contact the customer to arrange a new order."};
   const code=result.error??"UNKNOWN";return NextResponse.json({error:messages[code]??"Could not review payment."},{status:code==="NOT_FOUND"?404:409});
  }
  return NextResponse.json(result);
 }catch{return NextResponse.json({error:"Could not review this payment."},{status:500});}
}
