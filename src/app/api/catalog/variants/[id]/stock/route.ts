import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
type Context={params:Promise<{id:string}>};
const schema=z.object({
  action:z.enum(["SET","INCREASE","DECREASE"]),
  quantity:z.number().int().min(0).max(1000000),
  reason:z.string().trim().min(3).max(300),
});
export async function POST(request:Request,context:Context) {
  const user=await getCurrentUser();
  if(!user||user.role!=="ADMIN") return NextResponse.json({error:"Administrator access required."},{status:403});
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success) return NextResponse.json({error:"Provide a valid stock action, quantity and reason."},{status:400});
  const {id}=await context.params;
  const {action,quantity,reason}=parsed.data;
  try {
    const result=await prisma.$transaction(async tx=>{
      const variant=await tx.productVariant.findUnique({where:{id},select:{id:true,stockQuantity:true,product:{select:{name:true}}}});
      if(!variant) throw new Error("VARIANT_NOT_FOUND");
      const before=variant.stockQuantity;
      const after=action==="SET"?quantity:action==="INCREASE"?before+quantity:before-quantity;
      if(after<0) throw new Error("INSUFFICIENT_STOCK");
      const changed=await tx.productVariant.updateMany({
        where:{id,...(action==="DECREASE"?{stockQuantity:{gte:quantity}}:{stockQuantity:before})},
        data:{stockQuantity:action==="SET"?quantity:action==="INCREASE"?{increment:quantity}:{decrement:quantity}},
      });
      if(changed.count!==1) throw new Error("STOCK_CHANGED_RETRY");
      const adjustment=await tx.inventoryAdjustment.create({data:{variantId:id,adminId:user.id,action,quantity:Math.abs(after-before),stockBefore:before,stockAfter:after,reason}});
      return {variantId:id,productName:variant.product.name,stockBefore:before,stockAfter:after,adjustmentId:adjustment.id};
    });
    return NextResponse.json({result});
  } catch(error) {
    const code=error instanceof Error?error.message:"";
    if(code==="VARIANT_NOT_FOUND") return NextResponse.json({error:"Product variant not found."},{status:404});
    if(code==="INSUFFICIENT_STOCK") return NextResponse.json({error:"This adjustment would make stock negative."},{status:409});
    if(code==="STOCK_CHANGED_RETRY") return NextResponse.json({error:"Stock changed while you were updating it. Refresh and try again."},{status:409});
    return NextResponse.json({error:"Stock could not be adjusted."},{status:500});
  }
}
