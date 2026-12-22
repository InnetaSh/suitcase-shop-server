import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';

import { RegisterUserDTO } from '../types/auth.types.js';

export interface CreateSessionInput {
  userId: string;
  tokenHash: string;
  userAgent?: string | null;
  ip?: string | null;
  expiresAt: Date;
}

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

    async createSession(data: CreateSessionInput) {
      return await db.session.create({
        data: {
          userId: data.userId,
          tokenHash: data.tokenHash,
          userAgent: data.userAgent ?? null,
          ip: data.ip ?? null,
          expiresAt: data.expiresAt,
        },
      });
    },

    async findSessionByTokenHash(tokenHash: string) {
      return await db.session.findUnique({
        where: { tokenHash },
      });
    },

    async revokeSessionById(id: string) {
      return await db.session.update({
        where: { id },
        data: { revokedAt: new Date() },
      });
    },

    async revokeSessionByTokenHash(tokenHash: string) {
      return await db.session.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },

    async revokeAllUserSessions(userId: string) {
      return await db.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },
  };
}

export const authRepository = createAuthRepository();