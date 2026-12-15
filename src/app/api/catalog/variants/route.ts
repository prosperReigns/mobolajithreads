import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
const schema = z.object({
  productId: z.string().min(1),
  sku: z.string().trim().min(2).max(80),
  size: z.string().trim().max(40).nullable().optional(),
  colour: z.string().trim().max(60).nullable().optional(),
  priceOverride: z.number().finite().positive().max(100000000).nullable().optional(),
  stockQuantity: z.number().int().min(0).max(1000000).default(0),
});
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Variant details are invalid." }, { status: 400 });
  try {
    const variant = await prisma.productVariant.create({ data: parsed.data });
    return NextResponse.json({ variant }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return NextResponse.json({ error: "That SKU is already in use." }, { status: 409 });
      if (error.code === "P2003") return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    return NextResponse.json({ error: "The variant could not be created." }, { status: 500 });
  }
}
