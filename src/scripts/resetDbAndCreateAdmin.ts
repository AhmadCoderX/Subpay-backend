import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import prisma from '../utils/prisma';

async function main() {
  // Reset database - delete all data in correct order
  await prisma.deviceToken.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.oTP.deleteMany({});
  await prisma.user.deleteMany({});

  // Create admin user
  const adminEmail = 'admin@example.com';
  const adminPassword = bcrypt.hashSync('admin123', 10);
  
  await prisma.user.create({
    data: {
      name: 'Admin User',
      email: adminEmail,
      password: adminPassword,
      employeeId: 'EMP-AD-1',
      role: UserRole.ADMIN,
      isActive: true,
      isDeleted: false,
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