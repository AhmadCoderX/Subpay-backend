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
      name: 'Admin User',
      email: adminEmail,
      password: bcrypt.hashSync('admin123', 10),
      employeeId: 'EMP-AD-1',
      role: UserRole.ADMIN,
      isActive: true,
      isDeleted: false,
    },
  });
  console.log('Admin:', admin.email);

  // Create sample users for each role
  const users = [
    {
      name: 'Manager User',
      email: 'manager@example.com',
      password: 'manager123',
      employeeId: 'EMP-MA-1',
      role: UserRole.MANAGER,
    },
    {
      name: 'Moderator User',
      email: 'moderator@example.com',
      password: 'moderator123',
      employeeId: 'EMP-MO-1',
      role: UserRole.MODERATOR,
    },
    {
      name: 'Regular User 1',
      email: 'user1@example.com',
      password: 'user123',
      employeeId: 'EMP-US-1',
      role: UserRole.USER,
    },
    {
      name: 'Regular User 2',
      email: 'user2@example.com',
      password: 'user123',
      employeeId: 'EMP-US-2',
      role: UserRole.USER,
    },
  ];

  for (const userData of users) {
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {},
      create: {
        name: userData.name,
        email: userData.email,
        password: bcrypt.hashSync(userData.password, 10),
        employeeId: userData.employeeId,
        role: userData.role,
        isActive: true,
        isDeleted: false,
        createdBy: admin.id,
      },
    });
    console.log(`${userData.role}:`, user.email);
  }

  console.log('\nSample users created successfully!');
  console.log('You can login with any of these accounts:');
  console.log('- admin@example.com / admin123');
  console.log('- manager@example.com / manager123');
  console.log('- moderator@example.com / moderator123');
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