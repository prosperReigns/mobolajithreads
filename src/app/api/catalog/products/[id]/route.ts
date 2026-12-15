import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";

type Context = { params: Promise<{ id: string }> };
const updateSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  categoryId: z.string().min(1).optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  basePrice: z.number().finite().positive().max(100000000).optional(),
  compareAtPrice: z.number().finite().positive().max(100000000).nullable().optional(),
  status: z.enum(["DRAFT","PUBLISHED","ARCHIVED"]).optional(),
  isFeatured: z.boolean().optional(),
}).refine(data => Object.keys(data).length > 0, "Provide at least one field to update.");

export async function PATCH(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({error:"Administrator access required."},{status:403});
  const parsed=updateSchema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success) return NextResponse.json({error:"Product update is invalid."},{status:400});
  const {id}=await context.params;
  try {
    const product=await prisma.product.update({where:{id},data:parsed.data,include:{category:true,variants:true,images:true}});
    return NextResponse.json({product});
  } catch(error) {
    if(error && typeof error==="object" && "code" in error) {
      if(error.code==="P2025") return NextResponse.json({error:"Product not found."},{status:404});
      if(error.code==="P2002") return NextResponse.json({error:"That product URL slug is already in use."},{status:409});
      if(error.code==="P2003") return NextResponse.json({error:"Select an existing category."},{status:400});
    }
    return NextResponse.json({error:"The product could not be updated."},{status:500});
  }
}
