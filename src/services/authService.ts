import bcrypt from 'bcrypt';
import { authRepository as defaultauthRepository } from '../repositories/authRepository.js';

import { RegisterUserDTO, LoginUserDTO } from '../types/auth.types.js';
import { jwtUtils as defaultJwtUtils } from '../lib/jwt.js';
import { ConflictException } from '../errors/ConflictException.js';
import { UnauthorizedException } from '../errors/UnauthorizedException.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { ErrorMessages } from '../constants/errorMessages.js';

export interface AuthServiceDeps {
  authRepository: typeof defaultauthRepository;
  jwtUtils?: typeof defaultJwtUtils;
}

const defaultDeps: AuthServiceDeps = {
  authRepository: defaultauthRepository,
  jwtUtils: defaultJwtUtils,
};

export function createAuthService(deps: AuthServiceDeps = defaultDeps) {
  const { authRepository, jwtUtils = defaultJwtUtils } = deps;

  return {
    async register(data: RegisterUserDTO) {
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

      return {
        id: newUser.id,
        email: newUser.email,
        fullName: newUser.fullName,
        role: newUser.role,
        createdAt: newUser.createdAt,
      };
    },

    async login(data: LoginUserDTO) {
      const user = await authRepository.findByEmail(data.email);
      if (!user) {
        throw new UnauthorizedException('Invalid email or password');
      }

      const isPasswordValid = await bcrypt.compare(data.password, user.password);
      if (!isPasswordValid) {
        throw new UnauthorizedException('Invalid email or password');
      }

      const accessToken = jwtUtils.generateAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });
      const refreshToken = jwtUtils.generateRefreshToken({ userId: user.id });

      await authRepository.updateRefreshToken(user.id, refreshToken);

      return {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
        },
      };
    },

    async refreshTokens(incomingRefreshToken: string) {
      if (!incomingRefreshToken) {
        throw new BadRequestException('Refresh token is missing');
      }

      try {
        const payload = jwtUtils.verifyRefreshToken(incomingRefreshToken);
        const user = await authRepository.findById(payload.userId);

        if (!user || user.refreshToken !== incomingRefreshToken) {
          throw new UnauthorizedException('Invalid refresh token');
        }

        const accessToken = jwtUtils.generateAccessToken({
          userId: user.id,
          email: user.email,
          role: user.role,
        });
        const newRefreshToken = jwtUtils.generateRefreshToken({ userId: user.id });

        await authRepository.updateRefreshToken(user.id, newRefreshToken);

        return { accessToken, refreshToken: newRefreshToken };
      } catch (error) {
        if (error instanceof UnauthorizedException) {
          throw error;
        }
        throw new UnauthorizedException('Invalid or expired refresh token');
      }
    },

    async logout(userId: string) {
      await authRepository.updateRefreshToken(userId, null);
      return { message: 'Logged out successfully' };
    },
  };
}

export const authService = createAuthService();