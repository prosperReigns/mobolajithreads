import { getSiteProfile } from "@/lib/site-content";
export const metadata={title:"About Us"};
export const dynamic="force-dynamic";
export default async function AboutPage(){const profile=await getSiteProfile();return <><section className="page-hero"><p className="eyebrow">The story behind the stitch</p><h1>About Mobolaji Threads</h1><p>A modern expression of menswear, grounded in personal style and African elegance.</p></section><section className="content-section container"><div className="prose"><h2>Style with intention</h2><p>{profile.aboutIntro}</p><h2>Our approach</h2><p>{profile.aboutApproach}</p><h2>Visit our store</h2><p>{profile.shopAddress}. Our physical shop welcomes customers {profile.openingDays}, {profile.openingHours}. Sunday: Closed.</p></div></section></>;}
