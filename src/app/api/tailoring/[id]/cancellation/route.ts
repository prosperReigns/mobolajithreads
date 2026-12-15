import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";

type Props = { params: Promise<{ id: string }> };
const schema = z.object({ reason: z.string().trim().min(10).max(1500) });

export async function POST(request: Request, { params }: Props) {
  const customer = await getCurrentUser();
  if (!customer || customer.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please explain why you want to cancel this tailoring request." }, { status: 400 });

  try {
    const result = await prisma.$transaction(async tx => {
      const item = await tx.tailoringRequest.findFirst({
        where: { id, customerId: customer.id },
        include: { quotes: { where: { status: "ACCEPTED" }, orderBy: { acceptedAt: "desc" }, take: 1, include: { payments: { where: { status: "SUCCESS" }, orderBy: { paidAt: "asc" } } } } },
      });
      if (!item) return { error: "NOT_FOUND" } as const;
      if (["COMPLETED", "DECLINED", "CANCELLED"].includes(item.status)) return { error: "NOT_CANCELLABLE" } as const;
      const selectedQuote = item.quotes[0];
      if (!selectedQuote) return { error: "NO_ACCEPTED_QUOTE" } as const;
      // Use the same quote lock as payment settlement so cancellation and deposit cannot race.
      await tx.$queryRawUnsafe("SELECT id FROM `TailoringQuote` WHERE id = ? FOR UPDATE", selectedQuote.id);
      const quote = await tx.tailoringQuote.findUnique({ where: { id: selectedQuote.id }, include: { payments: { where: { status: "SUCCESS" }, orderBy: { paidAt: "asc" } } } });
      if (!quote || quote.status !== "ACCEPTED") return { error: "NO_ACCEPTED_QUOTE" } as const;
      const existing = await tx.tailoringCancellation.findFirst({ where: { requestId: id, status: { in: ["PENDING", "APPROVED"] } } });
      if (existing) return { error: "ALREADY_REQUESTED" } as const;

      const paidPayments = quote.payments;
      const depositPaid = paidPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      const orderPlacedAt = quote.acceptedAt;
      const policyWindowEndsAt = orderPlacedAt ? new Date(orderPlacedAt.getTime() + 24 * 60 * 60 * 1000) : new Date();
      const withinWindow = Boolean(orderPlacedAt && Date.now() <= policyWindowEndsAt.getTime());
      const refundAmount = withinWindow ? depositPaid : Math.round((depositPaid * 2 / 3) * 100) / 100;
      const retainedAmount = Math.round((depositPaid - refundAmount) * 100) / 100;

      const cancellation = await tx.tailoringCancellation.create({
        data: {
          requestId: item.id, quoteId: quote.id, customerId: customer.id,
          reason: parsed.data.reason, depositPaid, refundAmount, retainedAmount, policyWindowEndsAt,
        },
      });
      const admin = await tx.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
      if (admin) await tx.notification.create({ data: {
        userId: admin.id, title: "Tailoring cancellation requested",
        message: `Customer requested cancellation of ${item.requestNumber}. Proposed refund: ₦${refundAmount.toLocaleString("en-NG")}.`,
        link: `/admin/tailoring/${item.id}`,
      } });
      return { cancellation, policy: { depositPaid, refundAmount, retainedAmount, within24Hours: withinWindow } };
    }, { isolationLevel: "ReadCommitted" });
    if ("error" in result) {
      const messages: Record<string, string> = {
        NOT_FOUND: "Tailoring request not found.",
        NOT_CANCELLABLE: "This tailoring request can no longer be cancelled.",
        NO_ACCEPTED_QUOTE: "An accepted quotation is required before requesting cancellation.",
        ALREADY_REQUESTED: "A cancellation request has already been submitted or approved for this order.",
      };
      const errorCode = result.error ?? "UNKNOWN";
      return NextResponse.json({ error: messages[errorCode] ?? "Could not submit the cancellation request." }, { status: errorCode === "NOT_FOUND" ? 404 : 409 });
    }
    return NextResponse.json({ ...result, message: "Your cancellation request has been sent for administrator review. No refund has been issued yet." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit the cancellation request." }, { status: 500 });
  }
}
