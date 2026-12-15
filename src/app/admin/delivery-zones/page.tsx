import { requireAdmin } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { DeliveryZoneManager } from "@/components/admin/delivery-zone-manager";
export const metadata={title:"Delivery zones"};
export default async function AdminDeliveryPage(){
 await requireAdmin();
 const initialZones=await prisma.deliveryZone.findMany({orderBy:[{fulfilmentType:"asc"},{name:"asc"}]});
 return <><section className="page-hero"><p className="eyebrow">Fulfilment settings</p><h1>Delivery zones</h1><p>Set the areas you serve and the delivery fees customers see at checkout.</p></section><DeliveryZoneManager initialZones={initialZones.map(zone=>({...zone,fee:zone.fee.toString()}))} /></>;
}
