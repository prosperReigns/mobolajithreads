import "server-only";
import { prisma } from "@/lib/prisma";
export type SiteProfile={
 announcement:string;heroEyebrow:string;heroTitle:string;heroDescription:string;
 aboutIntro:string;aboutApproach:string;shopAddress:string;phone:string;whatsapp:string;email:string;
 openingDays:string;openingHours:string;instagramUrl:string;
};
export const defaultSiteProfile:SiteProfile={
 announcement:"Considered style · Thoughtful craftsmanship · Made for you",
 heroEyebrow:"Modern African elegance",
 heroTitle:"Style that speaks before you do.",
 heroDescription:"Thoughtful menswear and personal tailoring, where contemporary expression meets the richness of African style.",
 aboutIntro:"Mobolaji Threads brings together ready-to-wear menswear and bespoke tailoring. From traditional outfits to contemporary essentials, the aim is to help every customer find a style that feels personal.",
 aboutApproach:"We believe great clothing is about thoughtful details, a considered fit and confidence in every occasion.",
 shopAddress:"Ikotun, Lagos, Nigeria",phone:"",whatsapp:"",email:"",
 openingDays:"Monday – Saturday",openingHours:"9:00 AM – 5:00 PM",instagramUrl:""
};
export async function getSiteProfile():Promise<SiteProfile>{
 try{
  const setting=await prisma.siteSetting.findUnique({where:{key:"site_profile"},select:{value:true}});
  if(!setting||!setting.value||typeof setting.value!=="object"||Array.isArray(setting.value))return defaultSiteProfile;
  const value=setting.value as Record<string,unknown>;
  return Object.fromEntries(Object.keys(defaultSiteProfile).map(key=>[key,typeof value[key]==="string"?value[key]:defaultSiteProfile[key as keyof SiteProfile]])) as SiteProfile;
 }catch{return defaultSiteProfile;}
}
