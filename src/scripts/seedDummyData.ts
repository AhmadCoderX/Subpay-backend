import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import prisma from '../utils/prisma';

async function main() {
  // Create Admin
  const adminEmail = 'admin@example.com';
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: bcrypt.hashSync('admin123', 10),
      fullName: 'Admin User',
      role: UserRole.ADMIN,
    },
  });
  console.log('Admin:', admin.email);

  // Create sample users (USER and ADMIN only per schema)
  const users = [
    {
      fullName: 'Regular User 1',
      email: 'user1@example.com',
      password: 'user123',
      role: UserRole.USER,
    },
    {
      fullName: 'Regular User 2',
      email: 'user2@example.com',
      password: 'user123',
      role: UserRole.USER,
    },
  ];

  for (const userData of users) {
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {},
      create: {
        email: userData.email,
        passwordHash: bcrypt.hashSync(userData.password, 10),
        fullName: userData.fullName,
        role: userData.role,
      },
    });
    console.log(`${userData.role}:`, user.email);
  }

  console.log('\nSample users created successfully!');
  console.log('You can login with any of these accounts:');
  console.log('- admin@example.com / admin123');
  console.log('- user1@example.com / user123');
  console.log('- user2@example.com / user123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });