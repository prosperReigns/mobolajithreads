import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/current-user";
import { defaultSiteProfile } from "@/lib/site-content";
const schema=z.object({
 announcement:z.string().trim().max(180).default(defaultSiteProfile.announcement),
 heroEyebrow:z.string().trim().max(100).default(defaultSiteProfile.heroEyebrow),
 heroTitle:z.string().trim().min(5).max(140),
 heroDescription:z.string().trim().max(500),
 aboutIntro:z.string().trim().max(2000),
 aboutApproach:z.string().trim().max(2000),
 shopAddress:z.string().trim().max(300),
 phone:z.string().trim().max(40),
 whatsapp:z.string().trim().max(40),
 email:z.union([z.literal(""),z.email()]).default(""),
 openingDays:z.string().trim().max(100),
 openingHours:z.string().trim().max(100),
 instagramUrl:z.union([z.literal(""),z.url()]).default("")
});
export async function GET(){
 const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const setting=await prisma.siteSetting.findUnique({where:{key:"site_profile"}});
 return NextResponse.json({profile:{...defaultSiteProfile,...(setting?.value&&typeof setting.value==="object"&&!Array.isArray(setting.value)?setting.value:{})}});
}
export async function PUT(request:Request){
 const user=await getCurrentUser();if(!user||user.role!=="ADMIN")return NextResponse.json({error:"Administrator access required."},{status:403});
 const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Check the website content fields and contact details."},{status:400});
 const profile=parsed.data;
 try{await prisma.siteSetting.upsert({where:{key:"site_profile"},create:{key:"site_profile",value:profile as never},update:{value:profile as never}});return NextResponse.json({profile,message:"Website profile saved."});}
 catch{return NextResponse.json({error:"Website profile could not be saved."},{status:500});}
}
