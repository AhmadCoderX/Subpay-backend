import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import prisma from '../utils/prisma';

const ADMIN_CREDENTIALS = [
  { email: 'admin@subpay.com', fullName: 'Admin One', password: 'Admin@123' },
  { email: 'admin2@subpay.com', fullName: 'Admin Two', password: 'Admin@123' },
];

async function main() {
  for (const cred of ADMIN_CREDENTIALS) {
    const passwordHash = await bcrypt.hash(cred.password, 12);
    await prisma.user.upsert({
      where: { email: cred.email },
      update: { passwordHash, fullName: cred.fullName, role: UserRole.ADMIN },
      create: {
        email: cred.email,
        passwordHash,
        fullName: cred.fullName,
        role: UserRole.ADMIN,
      },
    });
    console.log(`Admin user ensured: ${cred.email}`);
  }
  console.log('\nAdmin credentials (use these to access admin dashboard):');
  console.log('  1. admin@subpay.com / Admin@123');
  console.log('  2. admin2@subpay.com / Admin@123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
