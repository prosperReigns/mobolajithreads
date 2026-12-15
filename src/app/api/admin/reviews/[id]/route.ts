import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
type Context={params:Promise<{id:string}>};
export async function PATCH(request:Request,context:Context){const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});const parsed=z.object({isApproved:z.boolean()}).safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Choose whether to publish this review."},{status:400});const {id}=await context.params;const review=await prisma.productReview.updateMany({where:{id},data:{isApproved:parsed.data.isApproved}});if(!review.count)return NextResponse.json({error:"Review not found."},{status:404});return NextResponse.json({success:true});}
