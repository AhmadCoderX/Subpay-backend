import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import prisma from "./prisma";

const DEFAULT_ADMIN_EMAIL = "ashrafqurratulain@gmail.com";
const DEFAULT_ADMIN_PASSWORD = "Admin@123";
const DEFAULT_ADMIN_FULLNAME = "Subpay Admin";

export async function ensureDefaultAdmin(): Promise<void> {
  const existing = await prisma.user.findUnique({
    where: { email: DEFAULT_ADMIN_EMAIL },
  });

  if (existing) {
    if (existing.role === UserRole.ADMIN) return;
    await prisma.user.update({
      where: { id: existing.id },
      data: { role: UserRole.ADMIN },
    });
    return;
  }

  const passwordHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 12);
  await prisma.user.create({
    data: {
      email: DEFAULT_ADMIN_EMAIL,
      passwordHash,
      fullName: DEFAULT_ADMIN_FULLNAME,
      role: UserRole.ADMIN,
    },
  });
  console.log(`Default admin created: ${DEFAULT_ADMIN_EMAIL}`);
}
