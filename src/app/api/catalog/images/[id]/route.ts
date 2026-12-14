import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { deleteCloudinaryImage } from "@/lib/cloudinary";
type Context = { params: Promise<{ id: string }> };
const schema = z.object({ altText: z.string().trim().max(180).nullable().optional(), isPrimary: z.boolean().optional() }).refine(value => Object.keys(value).length > 0);
export async function PATCH(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Image details are invalid." }, { status: 400 });
  const { id } = await context.params;
  try {
    const image = await prisma.$transaction(async tx => {
      const existing = await tx.productImage.findUnique({ where: { id }, select: { id: true, productId: true } });
      if (!existing) throw new Error("IMAGE_NOT_FOUND");
      if (parsed.data.isPrimary === true) await tx.productImage.updateMany({ where: { productId: existing.productId }, data: { isPrimary: false } });
      return tx.productImage.update({ where: { id }, data: parsed.data });
    });
    return NextResponse.json({ image });
  } catch (error) {
    if (error instanceof Error && error.message === "IMAGE_NOT_FOUND") return NextResponse.json({ error: "Product image not found." }, { status: 404 });
    return NextResponse.json({ error: "The image could not be updated." }, { status: 500 });
  }
}
export async function DELETE(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const { id } = await context.params;
  const image = await prisma.productImage.findUnique({ where: { id }, select: { id: true, publicId: true } });
  if (!image) return NextResponse.json({ error: "Product image not found." }, { status: 404 });
  try {
    if (image.publicId) await deleteCloudinaryImage(image.publicId);
    await prisma.productImage.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "The image could not be deleted. Please retry." }, { status: 502 });
  }
}
