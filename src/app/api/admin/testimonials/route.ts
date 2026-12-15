import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
export const dynamic="force-dynamic";
const schema=z.object({customerName:z.string().trim().min(2).max(100),quote:z.string().trim().min(8).max(1500),imageUrl:z.string().url().optional().nullable(),isPublished:z.boolean().default(false),sortOrder:z.number().int().min(0).max(100000).default(0)});
export async function GET(){const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});const testimonials=await prisma.testimonial.findMany({orderBy:[{sortOrder:"asc"},{createdAt:"desc"}]});return NextResponse.json({testimonials});}
export async function POST(request:Request){const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Enter a customer name and a testimonial."},{status:400});const testimonial=await prisma.testimonial.create({data:parsed.data});return NextResponse.json({testimonial},{status:201});}
