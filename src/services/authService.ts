import bcrypt from 'bcrypt';
import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';
import { authRepository as defaultauthRepository } from '../repositories/authRepository.js';
import { RegisterUserDTO, LoginUserDTO } from '../types/auth.types.js';
import { jwtUtils as defaultJwtUtils } from '../lib/jwt.js';
import { ConflictException } from '../errors/ConflictException.js';
import { UnauthorizedException } from '../errors/UnauthorizedException.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { ErrorMessages } from '../constants/errorMessages.js';
import { generateOpaqueToken, hashToken } from '../utils/tokenHash.js';

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 дней

export interface SessionMeta {
  userAgent?: string;
  ip?: string;
}

export interface AuthServiceDeps {
  authRepository: typeof defaultauthRepository;
  jwtUtils?: typeof defaultJwtUtils;
  db?: PrismaClient;
}

const defaultDeps: AuthServiceDeps = {
  authRepository: defaultauthRepository,
  jwtUtils: defaultJwtUtils,
  db: defaultPrisma,
};

export function createAuthService(deps: AuthServiceDeps = defaultDeps) {
  const { authRepository, jwtUtils = defaultJwtUtils, db = defaultPrisma } = deps;

  async function issueSession(
    user: {
      id: string;
      email: string;
      role: string;
      fullName?: string | null;
      createdAt?: Date;
    },
    meta: SessionMeta = {}
  ) {
    const accessToken = jwtUtils.generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const refreshToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    await authRepository.createSession({
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        ...(user.createdAt ? { createdAt: user.createdAt } : {}),
      },
    };
  }

  return {
    async register(data: RegisterUserDTO, meta: SessionMeta = {}) {
      const existingUser = await authRepository.findByEmail(data.email);
      if (existingUser) {
        throw new ConflictException(ErrorMessages.USER_ALREADY_EXISTS);
      }

      const hashedPassword = await bcrypt.hash(data.password, 10);
      const newUser = await authRepository.create({
        email: data.email,
        password: hashedPassword,
        ...(data.fullName ? { fullName: data.fullName } : {}),
      });

      return issueSession(newUser, meta);
    },

    async login(data: LoginUserDTO, meta: SessionMeta = {}) {
      const user = await authRepository.findByEmail(data.email);
      if (!user || user.deletedAt) {
        throw new UnauthorizedException('Invalid email or password');
      }

      const isPasswordValid = await bcrypt.compare(data.password, user.password);
      if (!isPasswordValid) {
        throw new UnauthorizedException('Invalid email or password');
      }

      return issueSession(user, meta);
    },

    async refreshTokens(incomingRefreshToken: string, meta: SessionMeta = {}) {
      if (!incomingRefreshToken) {
        throw new BadRequestException('Refresh token is missing');
      }

      const tokenHash = hashToken(incomingRefreshToken);
      const session = await authRepository.findSessionByTokenHash(tokenHash);

      if (!session) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const now = new Date();

      if (session.revokedAt) {
        await authRepository.revokeAllUserSessions(session.userId);
        throw new UnauthorizedException('Refresh token has been revoked');
      }

      if (session.expiresAt <= now) {
        await authRepository.revokeSessionById(session.id);
        throw new UnauthorizedException('Refresh token has expired');
      }

      const user = await authRepository.findById(session.userId);
      if (!user || user.deletedAt) {
        throw new UnauthorizedException('User not found');
      }

      const newRefreshToken = generateOpaqueToken();
      const newExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

      await db.$transaction(async (tx) => {
        const revoked = await tx.session.updateMany({
          where: {
            id: session.id,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });

        if (revoked.count !== 1) {
          const latest = await tx.session.findUnique({
            where: { id: session.id },
            select: { revokedAt: true },
          });

          if (latest?.revokedAt) {
            await tx.session.updateMany({
              where: { userId: session.userId, revokedAt: null },
              data: { revokedAt: now },
            });
          }

          throw new UnauthorizedException('Refresh token has been revoked');
        }

        await tx.session.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(newRefreshToken),
            userAgent: meta.userAgent ?? session.userAgent ?? null,
            ip: meta.ip ?? session.ip ?? null,
            expiresAt: newExpiresAt,
          },
        });
      });

      const accessToken = jwtUtils.generateAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      return { accessToken, refreshToken: newRefreshToken };
    },

    async logout(incomingRefreshToken?: string) {
      if (incomingRefreshToken) {
        await authRepository.revokeSessionByTokenHash(hashToken(incomingRefreshToken));
      }
      return { message: 'Logged out successfully' };
    },
  };
}

export const authService = createAuthService();