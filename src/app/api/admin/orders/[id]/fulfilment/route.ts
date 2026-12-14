import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  status: z.enum(["CONFIRMED","PROCESSING","READY_FOR_PICKUP","DISPATCHED","COMPLETED"]).optional(),
  provider: z.string().trim().max(120).optional().nullable(),
  trackingReference: z.string().trim().max(180).optional().nullable(),
  estimatedAt: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(1500).optional().nullable(),
  deliveryStatus: z.enum(["PENDING","PREPARING","DISPATCHED","IN_TRANSIT","DELIVERED","FAILED","RETURNED"]).optional(),
});

const allowed: Record<string, string[]> = {
  PENDING_PAYMENT: ["CONFIRMED"],
  CONFIRMED: ["PROCESSING"],
  PROCESSING: ["READY_FOR_PICKUP","DISPATCHED"],
  READY_FOR_PICKUP: ["COMPLETED"],
  DISPATCHED: ["COMPLETED"],
};

export async function PATCH(request: Request, context: Context) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the fulfilment details and selected status." }, { status: 400 });
  const input = parsed.data;

  try {
    const result = await prisma.$transaction(async tx => {
      const order = await tx.order.findUnique({ where: { id }, include: { delivery: true } });
      if (!order) return { error: "NOT_FOUND" } as const;
      if (input.status && input.status !== order.status && !allowed[order.status]?.includes(input.status)) return { error: "INVALID_TRANSITION" } as const;
      if (input.status === "CONFIRMED" && Number(order.amountPaid) < Number(order.total)) return { error: "UNPAID" } as const;
      if (input.status === "READY_FOR_PICKUP" && order.fulfilmentType !== "STORE_PICKUP") return { error: "WRONG_FULFILMENT" } as const;
      if (input.status === "DISPATCHED" && order.fulfilmentType === "STORE_PICKUP") return { error: "WRONG_FULFILMENT" } as const;
      if (input.status === "COMPLETED" && order.fulfilmentType !== "STORE_PICKUP" && order.delivery?.status !== "DELIVERED" && input.deliveryStatus !== "DELIVERED") return { error: "NOT_DELIVERED" } as const;
      if (input.status === "DISPATCHED" && (!input.provider?.trim() && !order.delivery?.provider || !input.trackingReference?.trim() && !order.delivery?.trackingReference)) return { error: "TRACKING_REQUIRED" } as const;

      if (order.fulfilmentType !== "STORE_PICKUP") {
        const deliveryData = {
          ...(input.provider !== undefined ? { provider: input.provider || null } : {}),
          ...(input.trackingReference !== undefined ? { trackingReference: input.trackingReference || null } : {}),
          ...(input.estimatedAt !== undefined ? { estimatedAt: input.estimatedAt ? new Date(input.estimatedAt) : null } : {}),
          ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
          ...(input.deliveryStatus ? { status: input.deliveryStatus } : input.status === "DISPATCHED" ? { status: "DISPATCHED" as const } : {}),
          ...(input.deliveryStatus === "DISPATCHED" || input.status === "DISPATCHED" ? { dispatchedAt: new Date() } : {}),
          ...(input.deliveryStatus === "DELIVERED" ? { deliveredAt: new Date() } : {}),
        };
        if (order.delivery) await tx.delivery.update({ where: { orderId: id }, data: deliveryData });
        else await tx.delivery.create({ data: { orderId: id, ...deliveryData } });
      }

      const nextOrderStatus = input.status ?? (input.deliveryStatus === "DELIVERED" && order.status === "DISPATCHED" ? "COMPLETED" : undefined);
      const updated = nextOrderStatus && nextOrderStatus !== order.status
        ? await tx.order.update({ where: { id }, data: { status: nextOrderStatus, ...(nextOrderStatus === "COMPLETED" ? { completedAt: new Date() } : {}) } })
        : order;
      await tx.notification.create({ data: {
        userId: order.customerId,
        title: "Order update",
        message: nextOrderStatus && nextOrderStatus !== order.status
          ? `Your order ${order.orderNumber} is now ${nextOrderStatus.replaceAll("_"," ").toLowerCase()}.`
          : `Your order ${order.orderNumber} delivery information has been updated.`,
        link: `/account/orders/${order.id}`,
      } });
      return { order: updated };
    });
    if ("error" in result) {
      const errors: Record<string,string> = {
        NOT_FOUND: "Order not found.",
        INVALID_TRANSITION: "That order status transition is not allowed.",
        UNPAID: "The order cannot be confirmed until the full amount has been recorded as paid.",
        WRONG_FULFILMENT: "That status does not match this order's fulfilment method.",
        NOT_DELIVERED: "Mark the delivery as delivered before completing this order.",
        TRACKING_REQUIRED: "Enter a delivery provider and tracking reference before dispatch.",
      };
      const code = result.error ?? "UNKNOWN";
      return NextResponse.json({ error: errors[code] ?? "Could not update the order." }, { status: code === "NOT_FOUND" ? 404 : 409 });
    }
    return NextResponse.json({ order: result.order, message: "Order fulfilment details updated." });
  } catch {
    return NextResponse.json({ error: "Could not update this order." }, { status: 500 });
  }
}
