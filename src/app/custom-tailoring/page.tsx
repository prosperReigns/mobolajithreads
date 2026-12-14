import { getCurrentUser } from "@/lib/auth/current-user";
import { TailoringRequestForm } from "@/components/tailoring/tailoring-request-form";
export const metadata = { title: "Custom Tailoring" };
export const dynamic = "force-dynamic";
export default async function CustomTailoringPage({searchParams}:{searchParams:Promise<{inspiration?:string}>}) {
  const [user,params] = await Promise.all([getCurrentUser(),searchParams]);
  const inspiration = typeof params.inspiration === "string" ? params.inspiration.slice(0,160) : "";
  return <><section className="page-hero"><p className="eyebrow">Made around you</p><h1>Your style, made personal.</h1><p>Bring your fabric, share your design inspiration and let us create a piece shaped around your measurements and occasion.</p></section>
    <section className="content-section container"><div className="prose">
      <h2>How bespoke tailoring works</h2><p>Tell us what you have in mind. Share reference photographs, describe the clothing and tell us when you would like it completed. We will review your request and discuss the design and measurements with you.</p>
      <h2>From request to finished piece</h2><p>After the design and measurements are agreed, we prepare a quotation. Production begins after you accept the quotation, the required deposit is confirmed and the order is approved for production.</p>
      <h2>Production timeframe</h2><p>Our standard production period is 14 calendar days, including Sundays and public holidays, from the confirmed production start date. Your preferred completion date is a request and will be confirmed by our team.</p>
      <h2>Bring your own fabric</h2><p>Customers generally provide the fabric for bespoke outfits. Additional materials and requirements will be discussed and included in the quotation.</p>
    </div><TailoringRequestForm signedIn={user?.role === "CUSTOMER"} initialInspiration={inspiration} /></section></>;
}
