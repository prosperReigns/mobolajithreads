import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";
import bcrypt from "bcryptjs";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

async function main() {
  const email = required("ADMIN_EMAIL").trim().toLowerCase();
  const fullName = process.env.ADMIN_NAME?.trim() || "Mobolaji Threads Administrator";
  const password = required("ADMIN_PASSWORD");
  if (password.length < 12) throw new Error("ADMIN_PASSWORD must contain at least 12 characters.");
  const databaseUrl = new URL(required("DATABASE_URL"));
  const adapter = new PrismaMariaDb({
    host: databaseUrl.hostname,
    port: Number(databaseUrl.port || 3306),
    user: decodeURIComponent(databaseUrl.username),
    password: decodeURIComponent(databaseUrl.password),
    database: databaseUrl.pathname.replace(/^\//, ""),
    connectionLimit: 2,
  });
  const prisma = new PrismaClient({ adapter });
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.role !== "ADMIN") {
      throw new Error("That email already belongs to a customer account. Choose a separate administrator email.");
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.upsert({
      where: { email },
      create: { fullName, email, passwordHash, role: "ADMIN", status: "ACTIVE" },
      update: { fullName, passwordHash, status: "ACTIVE" },
    });
    process.stdout.write(`Administrator account is ready for ${email}.\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : "Administrator provisioning failed"}\n`);
  process.exitCode = 1;
});
