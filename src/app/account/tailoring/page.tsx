import { requireCustomer } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
export const metadata = { title: "My Tailoring Requests" };
export const dynamic = "force-dynamic";
const labels: Record<string, string> = {
  SUBMITTED: "Received", UNDER_REVIEW: "Under review", AWAITING_CUSTOMER: "Awaiting your response",
  QUOTED: "Quotation ready", ACCEPTED: "Quote accepted", IN_PRODUCTION: "In production",
  FITTING: "Fitting", ADJUSTMENT: "Adjustment", READY: "Ready", COMPLETED: "Completed",
  DECLINED: "Declined", CANCELLED: "Cancelled",
};
export default async function TailoringAccountPage() {
  const user = await requireCustomer();
  const requests = await prisma.tailoringRequest.findMany({
    where: { customerId: user.id }, include: { quotes: { orderBy: { createdAt: "desc" }, take: 1 } },
    orderBy: { createdAt: "desc" },
  });
  return <><section className="page-hero"><p className="eyebrow">Made around you</p><h1>My tailoring requests</h1><p>Follow design discussions, quotations, production and fitting updates.</p></section>
    <section className="content-section container">{requests.length ? <div className="space-y-5">{requests.map(item => {
      const quote = item.quotes[0];
      return <article key={item.id} className="border border-[#e7e2d8] bg-[#fffefa] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wider text-[#a77a43]">{item.requestNumber}</p><h2 className="mt-1 font-serif text-2xl">{item.clothingType}</h2></div><span className="border border-[#d8d0c3] px-3 py-1 text-xs">{labels[item.status] ?? item.status}</span></div>
        <p className="mt-3 whitespace-pre-wrap text-sm text-[#77736b]">{item.designDescription}</p>
        <p className="mt-3 text-xs text-[#77736b]">Submitted {item.createdAt.toLocaleDateString("en-NG")}{item.preferredCompletionAt ? ` · Preferred completion ${item.preferredCompletionAt.toLocaleDateString("en-NG")}` : ""}</p>
        {quote && <div className="mt-4 border-t border-[#eee9df] pt-4"><p className="text-sm font-semibold">Latest quotation: {quote.quoteNumber}</p><p className="mt-1 text-sm">Total ₦{Number(quote.total).toLocaleString("en-NG")} · Deposit ₦{Number(quote.depositRequired).toLocaleString("en-NG")}</p><p className="mt-1 text-xs text-[#77736b]">Quotation status: {quote.status}</p></div>}
      </article>;
    })}</div> : <div className="product-empty"><h2 className="font-serif text-2xl">No tailoring requests yet.</h2><p className="mt-2">When you submit a design request, it will appear here.</p><a className="button mt-5" href="/custom-tailoring">Start a tailoring request</a></div>}</section></>;
}
