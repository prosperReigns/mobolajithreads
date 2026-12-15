import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";

export const runtime = "nodejs";
const schema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(24).regex(/^[+0-9][0-9\s().-]+$/),
  password: z.string().min(10).max(128),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Please provide a valid name, email, phone number and a password of at least 10 characters." }, { status: 400 });
    const { fullName, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();
    const phone = parsed.data.phone.replace(/[\s().-]/g, "");
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) return NextResponse.json({ error: "An account with this email already exists. Please sign in instead." }, { status: 409 });

    const user = await prisma.user.create({
      data: { fullName, email, phone, passwordHash: await hashPassword(password), role: "CUSTOMER" },
      select: { id: true, fullName: true, email: true, role: true },
    });
    const token = await createSessionToken({ sub: user.id, email: user.email, role: user.role });
    await setSessionCookie(token);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "An account with these details already exists." }, { status: 409 });
    }
    console.error("Customer registration failed", error);
    return NextResponse.json({ error: "We could not create your account right now. Please try again." }, { status: 500 });
  }
}
