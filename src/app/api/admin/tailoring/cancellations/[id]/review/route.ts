import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";

type Props = { params: Promise<{ id: string }> };
const schema = z.object({ decision: z.enum(["APPROVE", "REJECT"]), adminNote: z.string().trim().max(1500).optional().default("") });

export async function POST(request: Request, { params }: Props) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 });

  try {
    const result = await prisma.$transaction(async tx => {
      const selected = await tx.tailoringCancellation.findUnique({ where: { id }, select: { quoteId: true } });
      if (!selected) return { error: "NOT_FOUND" } as const;
      // Serialize approval with any in-flight Paystack deposit or balance settlement.
      await tx.$queryRawUnsafe("SELECT id FROM `TailoringQuote` WHERE id = ? FOR UPDATE", selected.quoteId);
      const cancellation = await tx.tailoringCancellation.findUnique({ where: { id }, include: { request: true } });
      if (!cancellation) return { error: "NOT_FOUND" } as const;
      if (cancellation.status !== "PENDING") return { error: "ALREADY_REVIEWED" } as const;
      const approved = parsed.data.decision === "APPROVE";
      const changed = await tx.tailoringCancellation.updateMany({
        where: { id, status: "PENDING" },
        data: { status: approved ? "APPROVED" : "REJECTED", reviewedById: admin.id, reviewedAt: new Date(), adminNote: parsed.data.adminNote || null },
      });
      if (changed.count !== 1) return { error: "ALREADY_REVIEWED" } as const;

      if (approved) {
        await tx.payment.updateMany({ where: { tailoringQuoteId: cancellation.quoteId, status: "REQUIRES_VERIFICATION" }, data: { status: "FAILED", verifiedById: admin.id, verifiedAt: new Date() } });
        await tx.tailoringRequest.update({ where: { id: cancellation.requestId }, data: { status: "CANCELLED" } });
        await tx.tailoringUpdate.create({ data: {
          requestId: cancellation.requestId, status: "CANCELLED",
          message: "The administrator approved the cancellation request. Refund approval recorded: ₦" + Number(cancellation.refundAmount).toLocaleString("en-NG") + ". The refund must be processed separately.",
        } });
      }
      await tx.notification.create({ data: {
        userId: cancellation.customerId,
        title: approved ? "Tailoring cancellation approved" : "Tailoring cancellation not approved",
        message: approved
          ? `Your cancellation request was approved. Refund amount recorded: ₦${Number(cancellation.refundAmount).toLocaleString("en-NG")}. The business will process the refund separately.`
          : "Your cancellation request was not approved. Please contact Mobolaji Threads if you need clarification.",
        link: "/account/tailoring",
      } });
      return { success: true, status: approved ? "APPROVED" : "REJECTED", refundAmount: Number(cancellation.refundAmount), retainedAmount: Number(cancellation.retainedAmount) };
    }, { isolationLevel: "ReadCommitted" });
    if ("error" in result) return NextResponse.json({ error: result.error === "NOT_FOUND" ? "Cancellation request not found." : "This cancellation request has already been reviewed." }, { status: result.error === "NOT_FOUND" ? 404 : 409 });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Could not review the cancellation request." }, { status: 500 });
  }
}
