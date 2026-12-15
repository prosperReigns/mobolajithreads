import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
}).refine(value => Object.keys(value).length > 0);
export async function PATCH(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Category details are invalid." }, { status: 400 });
  const { id } = await context.params;
  try {
    const category = await prisma.productCategory.update({ where: { id }, data: parsed.data });
    return NextResponse.json({ category });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2025") return NextResponse.json({ error: "Category not found." }, { status: 404 });
      if (error.code === "P2002") return NextResponse.json({ error: "That category slug is already in use." }, { status: 409 });
    }
    return NextResponse.json({ error: "The category could not be updated." }, { status: 500 });
  }
}
