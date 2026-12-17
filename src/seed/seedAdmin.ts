import bcrypt from 'bcrypt';
import { PrismaClient, Role } from '@prisma/client';
import 'dotenv/config';

export async function ensureAdminExists(prisma: PrismaClient) {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@suitcaseshop.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin12345!';
  const adminFullName = process.env.ADMIN_FULL_NAME || 'Store Admin';

  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: Role.ADMIN,
    },
    create: {
      email: adminEmail,
      password: hashedPassword,
      fullName: adminFullName,
      role: Role.ADMIN,
    },
  });

  console.log(`Admin ready: ${admin.email} (${admin.role})`);
  return admin;
}