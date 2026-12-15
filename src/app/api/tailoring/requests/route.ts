import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { deleteCloudinaryImage, uploadTailoringReference } from "@/lib/cloudinary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to view your tailoring requests." }, { status: 401 });
  const requests = await prisma.tailoringRequest.findMany({
    where: { customerId: user.id },
    include: { quotes: { orderBy: { createdAt: "desc" }, take: 1 } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to submit a tailoring request." }, { status: 401 });
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "The request form could not be read." }, { status: 400 });

  const clothingType = String(form.get("clothingType") ?? "").trim();
  const designDescription = String(form.get("designDescription") ?? "").trim();
  const specialInstructions = String(form.get("specialInstructions") ?? "").trim();
  const preferredRaw = String(form.get("preferredCompletionAt") ?? "").trim();
  if (clothingType.length < 2 || clothingType.length > 120) return NextResponse.json({ error: "Enter the type of outfit you want made." }, { status: 400 });
  if (designDescription.length < 20 || designDescription.length > 5000) return NextResponse.json({ error: "Describe your design in at least 20 characters." }, { status: 400 });
  if (specialInstructions.length > 2000) return NextResponse.json({ error: "Special instructions are too long." }, { status: 400 });

  let preferredCompletionAt: Date | null = null;
  if (preferredRaw) {
    preferredCompletionAt = new Date(`${preferredRaw}T12:00:00+01:00`);
    if (Number.isNaN(preferredCompletionAt.getTime())) return NextResponse.json({ error: "Choose a valid preferred completion date." }, { status: 400 });
  }

  const files = form.getAll("references").filter((item): item is File => item instanceof File && item.size > 0);
  if (files.length > MAX_IMAGES) return NextResponse.json({ error: "You can attach up to five reference images." }, { status: 400 });
  for (const file of files) {
    if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "Reference images must be JPG, PNG, WebP or AVIF." }, { status: 400 });
    if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Each reference image must be no larger than 8 MB." }, { status: 400 });
  }

  const uploaded: { url: string; publicId: string }[] = [];
  try {
    for (const file of files) uploaded.push(await uploadTailoringReference(file, user.id));
    const requestNumber = `MT-TR-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const created = await prisma.$transaction(async tx => {
      const tailoringRequest = await tx.tailoringRequest.create({
        data: {
          requestNumber, customerId: user.id, clothingType, designDescription,
          preferredCompletionAt, specialInstructions: specialInstructions || null,
          ...(uploaded.length ? { referenceImages: uploaded } : {}),
        },
      });
      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Tailoring request received",
          message: `We have received your request ${requestNumber}. Our team will review the design and get back to you.`,
          link: "/account/tailoring",
        },
      });
      return tailoringRequest;
    });
    return NextResponse.json({ request: created }, { status: 201 });
  } catch {
    await Promise.all(uploaded.map(image => deleteCloudinaryImage(image.publicId).catch(() => undefined)));
    return NextResponse.json({ error: "Your request could not be submitted. Please try again." }, { status: 500 });
  }
}
