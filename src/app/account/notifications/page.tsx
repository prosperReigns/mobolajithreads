import { requireCustomer } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { NotificationList } from "@/components/notifications/notification-list";
export const dynamic="force-dynamic";
export const metadata={title:"Notifications"};
export default async function NotificationsPage(){const user=await requireCustomer();const notifications=await prisma.notification.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},take:100});return <><section className="page-hero"><p className="eyebrow">Stay up to date</p><h1>Your notifications</h1><p>Order, payment, tailoring and delivery updates in one place.</p></section><NotificationList initialItems={notifications}/></>}
