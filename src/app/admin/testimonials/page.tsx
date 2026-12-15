import { requireAdmin } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { TestimonialManager } from "@/components/admin/testimonial-manager";
export const dynamic="force-dynamic";
export const metadata={title:"Testimonials"};
export default async function AdminTestimonialsPage(){await requireAdmin();const testimonials=await prisma.testimonial.findMany({orderBy:[{sortOrder:"asc"},{createdAt:"desc"}]});return <><section className="page-hero"><p className="eyebrow">Customer stories</p><h1>Testimonials</h1><p>Publish customer feedback only after receiving permission to display it.</p></section><TestimonialManager initialTestimonials={testimonials}/></>}
