import { requireAdmin } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { ReviewManager } from "@/components/admin/review-manager";
export const dynamic="force-dynamic";
export const metadata={title:"Product Reviews"};
export default async function AdminReviewsPage(){await requireAdmin();const reviews=await prisma.productReview.findMany({include:{product:{select:{name:true,slug:true}},user:{select:{fullName:true,email:true}},order:{select:{orderNumber:true,status:true}}},orderBy:{createdAt:"desc"},take:100});return <><section className="page-hero"><p className="eyebrow">Customer feedback</p><h1>Product reviews</h1><p>Moderate reviews from verified completed purchases before they appear publicly.</p></section><ReviewManager initialReviews={reviews.map(item=>({...item,createdAt:item.createdAt.toISOString()}))}/></>}
