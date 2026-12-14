import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";

export const dynamic = "force-dynamic";

const productSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(10000).optional().nullable(),
  basePrice: z.number().finite().positive().max(100000000),
  compareAtPrice: z.number().finite().positive().max(100000000).optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  isFeatured: z.boolean().default(false),
  variants: z.array(z.object({
    sku: z.string().trim().min(2).max(80),
    size: z.string().trim().max(40).optional().nullable(),
    colour: z.string().trim().max(60).optional().nullable(),
    priceOverride: z.number().finite().positive().optional().nullable(),
    stockQuantity: z.number().int().min(0).max(1000000).default(0),
  })).max(100).default([]),
  images: z.array(z.object({
    url: z.string().url(),
    altText: z.string().trim().max(180).optional().nullable(),
    isPrimary: z.boolean().default(false),
  })).max(20).default([]),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const search = searchParams.get("q")?.trim();
  const featured = searchParams.get("featured") === "true";
  try {
    const products = await prisma.product.findMany({
      where: {
        status: "PUBLISHED",
        ...(category ? { category: { slug: category, isActive: true } } : {}),
        ...(featured ? { isFeatured: true } : {}),
        ...(search ? { OR: [{ name: { contains: search } }, { description: { contains: search } }] } : {}),
      },
      include: {
        category: { select: { name: true, slug: true } },
        variants: { where: { isActive: true }, select: { id: true, sku: true, size: true, colour: true, priceOverride: true, stockQuantity: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], select: { id: true, url: true, altText: true, isPrimary: true } },
      },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: "The catalogue is temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });

  const parsed = productSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Product details are invalid. Check the name, slug, category, price and variant SKUs." }, { status: 400 });

  const { variants, images, ...data } = parsed.data;
  try {
    const product = await prisma.product.create({
      data: {
        ...data,
        variants: { create: variants },
        images: { create: images.map((image, index) => ({ ...image, sortOrder: index })) },
      },
      include: { category: true, variants: true, images: true },
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return NextResponse.json({ error: "That product slug or SKU is already in use." }, { status: 409 });
      if (error.code === "P2003") return NextResponse.json({ error: "Select an existing product category." }, { status: 400 });
    }
    return NextResponse.json({ error: "The product could not be created." }, { status: 500 });
  }
}
