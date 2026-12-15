import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const allowed = ["neck","chest","waist","hips","shoulder","sleeveLength","shirtLength","backLength","trouserLength","inseam","thigh","knee","ankle","height"];
function validate(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value as Record<string, unknown>);
  if (!entries.length || entries.length > allowed.length) return null;
  const result: Record<string, number> = {};
  for (const [key, raw] of entries) {
    if (!allowed.includes(key) || typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0 || raw > 400) return null;
    result[key] = Math.round(raw * 10) / 10;
  }
  return result;
}
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return NextResponse.json({error:"Sign in required."},{status:401});
  const profiles = await prisma.measurementProfile.findMany({where:{userId:user.id},orderBy:{updatedAt:"desc"}});
  return NextResponse.json({profiles});
}
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return NextResponse.json({error:"Sign in required."},{status:401});
  const body = await request.json().catch(()=>null) as Record<string, unknown> | null;
  const profileName = typeof body?.profileName === "string" ? body.profileName.trim() : "";
  const measurements = validate(body?.measurements);
  const notes = typeof body?.notes === "string" ? body.notes.trim() : "";
  if (profileName.length < 2 || profileName.length > 80) return NextResponse.json({error:"Give this measurement profile a name."},{status:400});
  if (!measurements) return NextResponse.json({error:"Enter valid positive measurements in centimetres."},{status:400});
  if (notes.length > 1000) return NextResponse.json({error:"Notes are too long."},{status:400});
  const profile = await prisma.measurementProfile.create({data:{userId:user.id,profileName,measurements,notes:notes||null}});
  return NextResponse.json({profile},{status:201});
}
