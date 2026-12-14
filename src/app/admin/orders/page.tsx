import Link from "next/link";
import { requireAdmin } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
export const metadata={title:"Orders"};
const money=(value:{toString():string})=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(value));
export default async function AdminOrdersPage(){
 await requireAdmin();
 const orders=await prisma.order.findMany({orderBy:{createdAt:"desc"},take:100,include:{customer:{select:{fullName:true,email:true}},items:true,delivery:true,payments:{orderBy:{createdAt:"desc"}}}});
 return <><section className="page-hero"><p className="eyebrow">Store operations</p><h1>Customer orders</h1><p>Review orders, payment state and fulfilment information.</p></section><section className="content-section container"><div className="overflow-x-auto border border-[#e7e2d8] bg-[#fffefa]"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[#f4f0e8] text-xs uppercase tracking-wider"><tr><th className="p-4">Order</th><th className="p-4">Customer</th><th className="p-4">Date</th><th className="p-4">Status</th><th className="p-4">Total</th><th className="p-4">Payment</th></tr></thead><tbody>{orders.map(order=><tr key={order.id} className="border-t border-[#eee9df]"><td className="p-4"><Link className="underline" href={"/account/orders/"+order.id}>{order.orderNumber}</Link><p className="mt-1 text-xs text-[#77736b]">{order.items.length} item(s)</p></td><td className="p-4">{order.customer.fullName}<p className="text-xs text-[#77736b]">{order.customer.email}</p></td><td className="p-4">{order.createdAt.toLocaleDateString("en-NG")}</td><td className="p-4">{order.status.replaceAll("_"," ")}</td><td className="p-4 font-semibold">{money(order.total)}</td><td className="p-4">{order.payments[0]?.status??"UNPAID"}</td></tr>)}</tbody></table>{!orders.length&&<p className="p-6 text-sm text-[#77736b]">No orders have been placed yet.</p>}</div></section></>;
}
