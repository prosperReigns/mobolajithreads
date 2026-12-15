import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address and password." }, { status: 400 });
    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE" ||
        !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return NextResponse.json({ error: "The email or password is incorrect." }, { status: 401 });
    }
    const token = await createSessionToken({ sub: user.id, email: user.email, role: user.role });
    await setSessionCookie(token);
    return NextResponse.json({ user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } });
  } catch (error) {
    console.error("Customer login failed", error);
    return NextResponse.json({ error: "We could not sign you in right now. Please try again." }, { status: 500 });
  }
}
