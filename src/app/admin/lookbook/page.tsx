import { requireAdmin } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { LookbookManager } from "@/components/admin/lookbook-manager";
export const metadata={title:"Lookbook · Administration"};
export const dynamic="force-dynamic";
export default async function AdminLookbookPage(){
 await requireAdmin();
 const entries=await prisma.lookbookEntry.findMany({orderBy:[{sortOrder:"asc"},{createdAt:"desc"}]});
 return <><section className="page-hero"><p className="eyebrow">Brand storytelling</p><h1>Fashion lookbook</h1><p>Publish editorial photographs and design inspiration independently from ready-to-wear stock.</p></section><LookbookManager initialEntries={entries}/></>;
}
