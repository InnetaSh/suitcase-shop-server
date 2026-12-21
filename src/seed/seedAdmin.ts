import bcrypt from 'bcrypt';
import { PrismaClient, Role } from '@prisma/client';
import { z } from 'zod';
import 'dotenv/config';

const seedEnvSchema = z.object({
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(12),
  ADMIN_FULL_NAME: z.string().min(1).default('Store Admin'),
});

const prisma = new PrismaClient();

async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FULL_NAME } = seedEnvSchema.parse(process.env);
  const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);

  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { role: Role.ADMIN },
    create: {
      email: ADMIN_EMAIL,
      password: hashedPassword,
      fullName: ADMIN_FULL_NAME,
      role: Role.ADMIN,
    },
  });

  console.log(`Admin ready: ${admin.email} (${admin.role})`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });