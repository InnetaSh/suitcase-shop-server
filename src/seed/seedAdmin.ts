import 'dotenv/config';
import bcrypt from 'bcrypt';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma, disconnectPrisma } from '../lib/prisma.js';

const seedEnvSchema = z.object({
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(12),
  ADMIN_FULL_NAME: z.string().min(1).default('Store Admin'),
});

async function main() {
  const parsed = seedEnvSchema.parse(process.env);
  const email = parsed.ADMIN_EMAIL.trim().toLowerCase();
  const fullName = parsed.ADMIN_FULL_NAME.trim();
  const hashedPassword = await bcrypt.hash(parsed.ADMIN_PASSWORD, 12);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      role: Role.ADMIN,
      fullName,
      deletedAt: null,
    },
    create: {
      email,
      password: hashedPassword,
      fullName,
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
    await disconnectPrisma();
  });
