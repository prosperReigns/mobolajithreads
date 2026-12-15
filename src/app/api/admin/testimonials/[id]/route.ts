import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
type Context={params:Promise<{id:string}>};
const schema=z.object({customerName:z.string().trim().min(2).max(100).optional(),quote:z.string().trim().min(8).max(1500).optional(),imageUrl:z.string().url().nullable().optional(),isPublished:z.boolean().optional(),sortOrder:z.number().int().min(0).max(100000).optional()}).refine(v=>Object.keys(v).length>0);
export async function PATCH(request:Request,context:Context){const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Testimonial details are invalid."},{status:400});const {id}=await context.params;const result=await prisma.testimonial.updateMany({where:{id},data:parsed.data});if(!result.count)return NextResponse.json({error:"Testimonial not found."},{status:404});return NextResponse.json({success:true});}
export async function DELETE(_request:Request,context:Context){const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});const {id}=await context.params;const result=await prisma.testimonial.deleteMany({where:{id}});if(!result.count)return NextResponse.json({error:"Testimonial not found."},{status:404});return NextResponse.json({success:true});}
