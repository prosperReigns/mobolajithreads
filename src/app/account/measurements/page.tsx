import { requireCustomer } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { MeasurementManager } from "@/components/measurements/measurement-manager";
export const metadata={title:"Saved Measurements"};
export const dynamic="force-dynamic";
export default async function MeasurementsPage(){const user=await requireCustomer();const profiles=await prisma.measurementProfile.findMany({where:{userId:user.id},orderBy:{updatedAt:"desc"}});return <><section className="page-hero"><p className="eyebrow">Your fit profile</p><h1>Saved measurements</h1><p>Keep private measurement profiles for future bespoke orders.</p></section><section className="content-section container"><p className="mb-6 max-w-2xl text-sm text-[#77736b]">Measurements are stored against your account and are only shown to you and authorised Mobolaji Threads administrators. All values are in centimetres.</p><MeasurementManager initialProfiles={profiles.map(p=>({...p,measurements:p.measurements as Record<string,number>,updatedAt:p.updatedAt.toISOString()}))}/></section></>}
