import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/../generated/prisma/client";
import { getCurrentUser } from "@/lib/auth/current-user";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  items: z.array(z.object({ variantId: z.string().min(1), quantity: z.number().int().min(1).max(20) })).min(1).max(50),
  fulfilmentType: z.enum(["STORE_PICKUP","LOCAL_DELIVERY","LAGOS_DELIVERY","NATIONWIDE_DELIVERY"]),
  deliveryZoneId: z.string().optional().nullable(),
  address: z.object({
    recipient: z.string().trim().min(2).max(120), phone: z.string().trim().min(7).max(24),
    state: z.string().trim().min(2).max(80), lga: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(100), street: z.string().trim().min(5).max(220),
    landmark: z.string().trim().max(180).optional().nullable(),
    saveAddress: z.boolean().default(true),
  }).optional(),
  preferredDeliveryAt: z.string().datetime().optional().nullable(),
});
function orderNumber() {
  return "MT-" + Date.now().toString(36).toUpperCase() + "-" + randomBytes(3).toString("hex").toUpperCase();
}
async function releaseExpired(tx: Prisma.TransactionClient) {
  const now = new Date();
  const expired = await tx.inventoryReservation.findMany({
    where: { status: "ACTIVE", expiresAt: { lte: now } },
    select: { id: true, orderId: true, variantId: true, quantity: true },
  });
  for (const reservation of expired) {
    const changed = await tx.inventoryReservation.updateMany({
      where: { id: reservation.id, status: "ACTIVE" },
      data: { status: "RELEASED", releasedAt: now },
    });
    if (changed.count === 1) {
      await tx.productVariant.update({ where: { id: reservation.variantId }, data: { stockQuantity: { increment: reservation.quantity } } });
    }
  }
  const orderIds = [...new Set(expired.map((item: { orderId: string }) => item.orderId))];
  if (orderIds.length) {
    await tx.order.updateMany({ where: { id: { in: orderIds }, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED" } });
  }
}
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  await prisma.$transaction(tx => releaseExpired(tx));
  const [addresses,zones] = await Promise.all([
    prisma.address.findMany({ where: { userId: user.id, isSaved: true }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }),
    prisma.deliveryZone.findMany({ where: { isActive: true }, orderBy: [{ fulfilmentType: "asc" }, { fee: "asc" }] }),
  ]);
  return NextResponse.json({ addresses, zones });
}
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check your items, delivery method and address details." }, { status: 400 });
  const input = parsed.data;
  if (input.fulfilmentType === "STORE_PICKUP" && input.deliveryZoneId) return NextResponse.json({ error: "Store pickup does not require a delivery zone." }, { status: 400 });
  if (input.fulfilmentType !== "STORE_PICKUP" && (!input.deliveryZoneId || !input.address)) return NextResponse.json({ error: "Choose a delivery zone and provide a delivery address." }, { status: 400 });
  if (input.preferredDeliveryAt && new Date(input.preferredDeliveryAt).getTime() < Date.now()) return NextResponse.json({ error: "Choose a future preferred delivery date." }, { status: 400 });
  const quantities = new Map<string, number>();
  for (const item of input.items) quantities.set(item.variantId, (quantities.get(item.variantId) ?? 0) + item.quantity);
  if ([...quantities.values()].some(quantity => quantity > 20)) return NextResponse.json({ error: "A maximum of 20 units per product option can be ordered." }, { status: 400 });
  try {
    const result = await prisma.$transaction(async tx => {
      await releaseExpired(tx);
      const variantIds = [...quantities.keys()];
      const variants = await tx.productVariant.findMany({
        where: { id: { in: variantIds }, isActive: true, product: { status: "PUBLISHED" } },
        include: { product: { select: { id: true, name: true, basePrice: true, status: true } } },
      });
      if (variants.length !== variantIds.length) throw new Error("ITEM_UNAVAILABLE");
      let subtotal = 0;
      const lines = variants.map(variant => {
        const quantity = quantities.get(variant.id)!;
        const unitPrice = Number(variant.priceOverride ?? variant.product.basePrice);
        subtotal += unitPrice * quantity;
        return { productId: variant.productId, variantId: variant.id, productName: variant.product.name,
          sku: variant.sku, selectedSize: variant.size, selectedColour: variant.colour,
          quantity, unitPrice, lineTotal: unitPrice * quantity };
      });
      let zone = null;
      if (input.fulfilmentType !== "STORE_PICKUP") {
        zone = await tx.deliveryZone.findFirst({ where: { id: input.deliveryZoneId!, isActive: true, fulfilmentType: input.fulfilmentType } });
        if (!zone) throw new Error("ZONE_UNAVAILABLE");
        const lgas = Array.isArray(zone.lgas) ? zone.lgas.filter((value): value is string => typeof value === "string") : [];
        if (zone.state && zone.state.toLowerCase() !== input.address!.state.toLowerCase()) throw new Error("ZONE_MISMATCH");
        if (lgas.length && !lgas.some(lga => lga.toLowerCase() === input.address!.lga.toLowerCase())) throw new Error("ZONE_MISMATCH");
      }
      let addressId: string | null = null;
      if (input.fulfilmentType !== "STORE_PICKUP" && input.address) {
        const address = await tx.address.create({ data: {
          userId: user.id, recipient: input.address.recipient, phone: input.address.phone,
          state: input.address.state, lga: input.address.lga, city: input.address.city,
          street: input.address.street, landmark: input.address.landmark || null,
          isSaved: input.address.saveAddress,
        }});
        addressId = address.id;
      }
      for (const line of lines) {
        const updated = await tx.productVariant.updateMany({
          where: { id: line.variantId!, isActive: true, stockQuantity: { gte: line.quantity } },
          data: { stockQuantity: { decrement: line.quantity } },
        });
        if (updated.count !== 1) throw new Error("INSUFFICIENT_STOCK");
      }
      const fee = Number(zone?.fee ?? 0);
      const order = await tx.order.create({
        data: {
          orderNumber: orderNumber(), customerId: user.id, addressId,
          fulfilmentType: input.fulfilmentType, deliveryZoneId: zone?.id ?? null,
          preferredDeliveryAt: input.preferredDeliveryAt ? new Date(input.preferredDeliveryAt) : null,
          subtotal, deliveryFee: fee, total: subtotal + fee, status: "PENDING_PAYMENT",
          items: { create: lines },
        },
        include: { items: true },
      });
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await tx.inventoryReservation.createMany({ data: lines.map(line => ({
        orderId: order.id, variantId: line.variantId!, quantity: line.quantity, expiresAt,
      }))});
      if (input.fulfilmentType !== "STORE_PICKUP") await tx.delivery.create({ data: { orderId: order.id, status: "PENDING" } });
      await tx.notification.create({ data: {
        userId: user.id, title: "Order created", message: "Your order " + order.orderNumber + " has been created. Complete payment within 30 minutes to keep the reserved stock.",
        link: "/account/orders",
      }});
      return { order, reservationExpiresAt: expiresAt };
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ ...result, message: "Your order is ready for payment." }, { status: 201 });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "ITEM_UNAVAILABLE") return NextResponse.json({ error: "One or more products are no longer available. Refresh your shopping bag." }, { status: 409 });
    if (reason === "INSUFFICIENT_STOCK") return NextResponse.json({ error: "Stock changed while placing your order. Please review your quantities." }, { status: 409 });
    if (reason === "ZONE_UNAVAILABLE" || reason === "ZONE_MISMATCH") return NextResponse.json({ error: "That delivery option is unavailable for the selected address. Choose another delivery zone." }, { status: 400 });
    return NextResponse.json({ error: "We could not create your order. Please try again." }, { status: 500 });
  }
}
