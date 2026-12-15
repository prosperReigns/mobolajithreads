import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

export const getCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  return prisma.user.findFirst({
    where: { id: session.sub, role: session.role, status: "ACTIVE" },
    select: { id: true, fullName: true, email: true, phone: true, role: true },
  });
});

export async function requireCustomer() {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") redirect("/account/login");
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") redirect("/admin/login");
  return user;
}
