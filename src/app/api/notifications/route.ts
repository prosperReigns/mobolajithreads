import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
export const dynamic="force-dynamic";
export async function GET(){const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});const notifications=await prisma.notification.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},take:100});return NextResponse.json({notifications,unreadCount:notifications.filter(item=>!item.readAt).length});}
export async function PATCH(){const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});await prisma.notification.updateMany({where:{userId:user.id,readAt:null},data:{readAt:new Date()}});return NextResponse.json({success:true});}
