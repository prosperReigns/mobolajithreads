import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
type Context={params:Promise<{id:string}>};
export async function PATCH(_request:Request,context:Context){const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});const {id}=await context.params;const result=await prisma.notification.updateMany({where:{id,userId:user.id,readAt:null},data:{readAt:new Date()}});if(!result.count)return NextResponse.json({success:true});return NextResponse.json({success:true});}
