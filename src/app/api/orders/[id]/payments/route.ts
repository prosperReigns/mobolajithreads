import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
type Context={params:Promise<{id:string}>};
const schema=z.object({amount:z.number().finite().positive().max(100000000),reference:z.string().trim().min(3).max(120),receiptUrl:z.string().url().optional().nullable()});
export async function POST(request:Request,context:Context){
 const customer=await getCurrentUser();if(!customer||customer.role!=="CUSTOMER")return NextResponse.json({error:"Sign in to continue."},{status:401});
 const {id}=await context.params;const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Enter a valid transfer amount and bank reference."},{status:400});
 const input=parsed.data;
 if(input.receiptUrl){try{const url=new URL(input.receiptUrl);if(url.protocol!=="https:"||url.hostname!=="res.cloudinary.com")return NextResponse.json({error:"Receipt must be a secure Cloudinary image URL."},{status:400});}catch{return NextResponse.json({error:"Receipt URL is invalid."},{status:400});}}
 try{
  const payment=await prisma.$transaction(async tx=>{
   const order=await tx.order.findFirst({where:{id,customerId:customer.id},include:{reservations:true}});
   if(!order)throw new Error("NOT_FOUND");
   if(order.origin!=="ONLINE_STORE")throw new Error("OFFLINE_ORDER");
   if(["CANCELLED","COMPLETED"].includes(order.status))throw new Error("CLOSED");
   const outstanding=Number(order.total)-Number(order.amountPaid);
   if(outstanding<=0.001)throw new Error("PAID");
   if(input.amount>outstanding+0.001)throw new Error("OVERPAYMENT");
   const pending=await tx.payment.findFirst({where:{orderId:id,status:"REQUIRES_VERIFICATION"},select:{id:true}});
   if(pending)throw new Error("PENDING");
   if(order.status==="PENDING_PAYMENT"){
    const now=new Date();
    if(!order.reservations.length||order.reservations.some(r=>r.status!=="ACTIVE"||r.expiresAt<=now))throw new Error("RESERVATION_EXPIRED");
    await tx.inventoryReservation.updateMany({where:{orderId:id,status:"ACTIVE"},data:{expiresAt:new Date(Date.now()+24*60*60*1000)}});
   }
   const created=await tx.payment.create({data:{orderId:id,method:"BANK_TRANSFER",status:"REQUIRES_VERIFICATION",amount:input.amount,providerReference:input.reference,receiptUrl:input.receiptUrl??null}});
   const admin=await tx.user.findFirst({where:{role:"ADMIN",status:"ACTIVE"},select:{id:true}});
   if(admin)await tx.notification.create({data:{userId:admin.id,title:"Store order transfer awaiting verification",message:`A customer submitted ₦${input.amount.toLocaleString("en-NG")} for order ${order.orderNumber}.`,link:`/admin/orders/${id}`}});
   return created;
  });
  return NextResponse.json({payment,message:"Transfer details submitted. Your order will be confirmed after the administrator verifies payment."},{status:201});
 }catch(error){
  const code=error instanceof Error?error.message:"";
  const errors:Record<string,string>={NOT_FOUND:"Order not found.",OFFLINE_ORDER:"Online balance payment is unavailable for orders started in the physical shop.",CLOSED:"This order is closed and cannot accept payment.",PAID:"This order has no outstanding balance.",OVERPAYMENT:"Payment cannot exceed the outstanding order balance.",PENDING:"A transfer is already awaiting administrator verification.",RESERVATION_EXPIRED:"Your stock reservation has expired. Please return to checkout and place the order again."};
  if(errors[code])return NextResponse.json({error:errors[code]},{status:code==="NOT_FOUND"?404:409});
  return NextResponse.json({error:"Could not submit payment details."},{status:500});
 }
}
