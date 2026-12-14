import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { deleteCloudinaryImage, uploadLookbookImage } from "@/lib/cloudinary";
type Context={params:Promise<{id:string}>};
const schema=z.object({title:z.string().trim().min(2).max(160).optional(),slug:z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),description:z.string().trim().max(3000).nullable().optional(),collection:z.string().trim().max(100).nullable().optional(),altText:z.string().trim().max(180).nullable().optional(),isPublished:z.boolean().optional(),sortOrder:z.number().int().min(0).max(100000).optional()}).refine(value=>Object.keys(value).length>0);
const allowed=new Set(["image/jpeg","image/png","image/webp","image/avif"]);
export async function PATCH(request:Request,context:Context){
 const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const {id}=await context.params;const existing=await prisma.lookbookEntry.findUnique({where:{id}});if(!existing)return NextResponse.json({error:"Lookbook entry not found."},{status:404});
 const isForm=request.headers.get("content-type")?.includes("multipart/form-data")??false;
 const form=isForm?await request.formData().catch(()=>null):null;
 const raw=isForm?{title:form?.get("title")??undefined,slug:form?.get("slug")??undefined,description:form?.get("description")??undefined,collection:form?.get("collection")??undefined,altText:form?.get("altText")??undefined,isPublished:form?.get("isPublished")==="true"?true:form?.get("isPublished")==="false"?false:undefined,sortOrder:form?.get("sortOrder")===null?undefined:Number(form?.get("sortOrder"))}:await request.json().catch(()=>null);
 const parsed=schema.safeParse(raw);if(!parsed.success)return NextResponse.json({error:"Lookbook details are invalid."},{status:400});
 const file=form?.get("file");if(file!==undefined&&file!==null&&!(file instanceof File))return NextResponse.json({error:"Choose a valid image."},{status:400});
 if(file instanceof File&&(!allowed.has(file.type)||file.size<1||file.size>8*1024*1024))return NextResponse.json({error:"Use a JPG, PNG, WebP or AVIF image smaller than 8 MB."},{status:400});
 let uploaded:{url:string;publicId:string}|null=null;
 try{
  const slug=parsed.data.slug??existing.slug;
  if(file instanceof File)uploaded=await uploadLookbookImage(file,slug);
  const entry=await prisma.lookbookEntry.update({where:{id},data:{...parsed.data,...(uploaded?{imageUrl:uploaded.url,publicId:uploaded.publicId}:{})}});
  if(uploaded&&existing.publicId)await deleteCloudinaryImage(existing.publicId).catch(()=>undefined);
  return NextResponse.json({entry});
 }catch(error){
  if(uploaded)await deleteCloudinaryImage(uploaded.publicId).catch(()=>undefined);
  if(error&&typeof error==="object"&&"code" in error&&error.code==="P2002")return NextResponse.json({error:"That lookbook URL slug is already in use."},{status:409});
  return NextResponse.json({error:"The lookbook entry could not be updated."},{status:502});
 }
}
export async function DELETE(_request:Request,context:Context){
 const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const {id}=await context.params;const entry=await prisma.lookbookEntry.findUnique({where:{id},select:{id:true,publicId:true}});
 if(!entry)return NextResponse.json({error:"Lookbook entry not found."},{status:404});
 try{await prisma.lookbookEntry.delete({where:{id}});if(entry.publicId)await deleteCloudinaryImage(entry.publicId).catch(()=>undefined);return NextResponse.json({success:true});}
 catch{return NextResponse.json({error:"The lookbook entry could not be deleted."},{status:500});}
}
