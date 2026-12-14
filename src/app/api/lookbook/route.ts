import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { deleteCloudinaryImage, uploadLookbookImage } from "@/lib/cloudinary";
export const dynamic="force-dynamic";
const schema=z.object({title:z.string().trim().min(2).max(160),slug:z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),description:z.string().trim().max(3000).optional().nullable(),collection:z.string().trim().max(100).optional().nullable(),altText:z.string().trim().max(180).optional().nullable(),isPublished:z.enum(["true","false"]).optional(),sortOrder:z.coerce.number().int().min(0).max(100000).optional()});
const allowed=new Set(["image/jpeg","image/png","image/webp","image/avif"]);
export async function GET(request:Request){
 const adminRequested=new URL(request.url).searchParams.get("admin")==="true";const user=adminRequested?await getCurrentUser():null;
 if(adminRequested&&(!user||user.role!=="ADMIN"))return NextResponse.json({error:"Administrator access required."},{status:403});
 const entries=await prisma.lookbookEntry.findMany({where:adminRequested?{}:{isPublished:true},orderBy:[{sortOrder:"asc"},{createdAt:"desc"}]});
 return NextResponse.json({entries});
}
export async function POST(request:Request){
 const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const form=await request.formData().catch(()=>null);if(!form)return NextResponse.json({error:"Submit a valid form."},{status:400});
 const parsed=schema.safeParse({title:form.get("title"),slug:form.get("slug"),description:form.get("description")||null,collection:form.get("collection")||null,altText:form.get("altText")||null,isPublished:form.get("isPublished")??"false",sortOrder:form.get("sortOrder")??0});
 const file=form.get("file");if(!parsed.success||!(file instanceof File))return NextResponse.json({error:"Enter a title and valid URL slug, and select an image."},{status:400});
 if(!allowed.has(file.type)||file.size<1||file.size>8*1024*1024)return NextResponse.json({error:"Use a JPG, PNG, WebP or AVIF image smaller than 8 MB."},{status:400});
 let uploaded:{url:string;publicId:string}|null=null;
 try{
  uploaded=await uploadLookbookImage(file,parsed.data.slug);
  const entry=await prisma.lookbookEntry.create({data:{...parsed.data,isPublished:parsed.data.isPublished==="true",imageUrl:uploaded.url,publicId:uploaded.publicId}});
  return NextResponse.json({entry},{status:201});
 }catch(error){
  if(uploaded)await deleteCloudinaryImage(uploaded.publicId).catch(()=>undefined);
  if(error&&typeof error==="object"&&"code" in error&&error.code==="P2002")return NextResponse.json({error:"That lookbook URL slug is already in use."},{status:409});
  return NextResponse.json({error:"The lookbook entry could not be created. Check Cloudinary configuration."},{status:502});
 }
}
