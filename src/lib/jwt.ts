import jwt, { JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
}

export interface RefreshTokenPayload {
  userId: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function assertAccessPayload(decoded: string | JwtPayload): TokenPayload {
  if (!isRecord(decoded)) {
    throw new Error('Invalid access token payload');
  }

  const { userId, email, role } = decoded;
  if (
    typeof userId !== 'string' ||
    userId.length === 0 ||
    typeof email !== 'string' ||
    email.length === 0 ||
    typeof role !== 'string' ||
    role.length === 0
  ) {
    throw new Error('Malformed access token payload');
  }

  return { userId, email, role };
}

function assertRefreshPayload(decoded: string | JwtPayload): RefreshTokenPayload {
  if (!isRecord(decoded)) {
    throw new Error('Invalid refresh token payload');
  }

  const { userId } = decoded;
  if (typeof userId !== 'string' || userId.length === 0) {
    throw new Error('Malformed refresh token payload');
  }

  return { userId };
}

export const jwtUtils = {
  generateAccessToken(payload: TokenPayload): string {
    return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      expiresIn: '15m',
    });
  },

  generateRefreshToken(payload: RefreshTokenPayload): string {
    return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
      algorithm: 'HS256',
      expiresIn: '7d',
    });
  },

  verifyAccessToken(token: string): TokenPayload {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    });
    return assertAccessPayload(decoded);
  },

  verifyRefreshToken(token: string): RefreshTokenPayload {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
    });
    return assertRefreshPayload(decoded);
  },
};
