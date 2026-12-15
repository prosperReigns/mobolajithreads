import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { deleteCloudinaryImage, uploadProductImage } from "@/lib/cloudinary";
type Context = { params: Promise<{ id: string }> };
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
export const runtime = "nodejs";
export async function POST(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const { id: productId } = await context.params;
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const altTextValue = form?.get("altText");
  const altText = typeof altTextValue === "string" ? altTextValue.trim().slice(0, 180) : "";
  const primaryRequested = form?.get("isPrimary") === "true";
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "Use a JPG, PNG, WebP or AVIF image." }, { status: 400 });
  if (file.size < 1 || file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Images must be smaller than 8 MB." }, { status: 400 });
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  try {
    const uploaded = await uploadProductImage(file, productId);
    try {
      const image = await prisma.$transaction(async tx => {
        const count = await tx.productImage.count({ where: { productId } });
        if (primaryRequested || count === 0) await tx.productImage.updateMany({ where: { productId }, data: { isPrimary: false } });
        return tx.productImage.create({ data: { productId, url: uploaded.url, publicId: uploaded.publicId, altText: altText || null, sortOrder: count, isPrimary: primaryRequested || count === 0 } });
      });
      return NextResponse.json({ image }, { status: 201 });
    } catch (error) {
      await deleteCloudinaryImage(uploaded.publicId).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Image upload failed.";
    return NextResponse.json({ error: message.includes("Cloudinary is not configured") ? message : "The image could not be uploaded. Check the file and Cloudinary configuration." }, { status: 502 });
  }
}
