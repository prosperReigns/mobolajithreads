import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  sku: z.string().trim().min(2).max(80).optional(),
  size: z.string().trim().max(40).nullable().optional(),
  colour: z.string().trim().max(60).nullable().optional(),
  priceOverride: z.number().finite().positive().max(100000000).nullable().optional(),
  isActive: z.boolean().optional(),
}).refine(value => Object.keys(value).length > 0);
export async function PATCH(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Variant details are invalid." }, { status: 400 });
  const { id } = await context.params;
  try {
    const variant = await prisma.productVariant.update({ where: { id }, data: parsed.data });
    return NextResponse.json({ variant });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2025") return NextResponse.json({ error: "Variant not found." }, { status: 404 });
      if (error.code === "P2002") return NextResponse.json({ error: "That SKU is already in use." }, { status: 409 });
    }
    return NextResponse.json({ error: "The variant could not be updated." }, { status: 500 });
  }
}
