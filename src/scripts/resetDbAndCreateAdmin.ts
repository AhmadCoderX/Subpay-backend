import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import prisma from '../utils/prisma';

async function main() {
  // Reset database - delete all data in correct order (only models that exist in schema)
  await prisma.oTP.deleteMany({});
  await prisma.notification.deleteMany({});
  await prisma.aIInsight.deleteMany({});
  await prisma.subscription.deleteMany({});
  await prisma.adminMetric.deleteMany({});
  await prisma.user.deleteMany({});

  // Create admin user
  const adminEmail = 'admin@example.com';
  const adminPasswordHash = bcrypt.hashSync('admin123', 10);

  await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      fullName: 'Admin User',
      role: UserRole.ADMIN,
    },
  });

  console.log('Database reset. Admin user created:', adminEmail);
  console.log('Default password: admin123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });