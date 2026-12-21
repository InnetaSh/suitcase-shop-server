import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';

import { RegisterUserDTO } from '../types/auth.types.js';

export function createAuthRepository(db: PrismaClient = defaultPrisma) {
  return {
    async findByEmail(email: string) {
      return await db.user.findUnique({
        where: { email },
      });
    },

    async findById(id: string) {
      return await db.user.findUnique({
        where: { id },
      });
    },

    async create(data: RegisterUserDTO) {
      return await db.user.create({
        data,
      });
    },

    async updateRefreshToken(id: string, refreshToken: string | null) {
      return await db.user.update({
        where: { id },
        data: { refreshToken },
      });
    },
  };
}

export const authRepository = createAuthRepository();