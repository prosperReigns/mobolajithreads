import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
export const dynamic="force-dynamic";
export async function GET(){const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});const reviews=await prisma.productReview.findMany({include:{product:{select:{name:true,slug:true}},user:{select:{fullName:true,email:true}},order:{select:{orderNumber:true,status:true}}},orderBy:{createdAt:"desc"},take:100});return NextResponse.json({reviews});}
