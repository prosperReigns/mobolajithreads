import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
export const dynamic = "force-dynamic";
const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(1000).optional().nullable(),
  parentId: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
});
export async function GET(request: Request) {
  const adminRequested = new URL(request.url).searchParams.get("admin") === "true";
  const user = adminRequested ? await getCurrentUser() : null;
  if (adminRequested && (!user || user.role !== "ADMIN")) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  try {
    const categories = await prisma.productCategory.findMany({
      where: adminRequested ? {} : { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true, description: true, imageUrl: true, parentId: true, isActive: true, sortOrder: true },
    });
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json({ error: "The catalogue is temporarily unavailable." }, { status: 503 });
  }
}
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const parsed = categorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please provide a valid category name and URL slug." }, { status: 400 });
  try {
    const category = await prisma.productCategory.create({ data: parsed.data });
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return NextResponse.json({ error: "A category with that URL slug already exists." }, { status: 409 });
    return NextResponse.json({ error: "The category could not be created." }, { status: 500 });
  }
}
