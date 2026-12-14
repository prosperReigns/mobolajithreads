import { requireAdmin } from "@/lib/auth/current-user";
import { getSiteProfile } from "@/lib/site-content";
import { SiteContentManager } from "@/components/admin/site-content-manager";
export const metadata={title:"Website content"};
export default async function AdminSiteContentPage(){await requireAdmin();const profile=await getSiteProfile();return <><section className="page-hero"><p className="eyebrow">Brand settings</p><h1>Website content</h1><p>Update the public homepage messaging, business story, contact details and opening hours.</p></section><SiteContentManager initialProfile={profile}/></>;}
