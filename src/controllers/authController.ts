import { Request, Response } from 'express';
import { authService as defaultAuthService } from '../services/authService.js';

import { UnauthorizedException } from '../errors/UnauthorizedException.js';
import { ErrorMessages } from '../constants/errorMessages.js';
import { sendSuccess } from '../utils/apiResponse.js';

export function createAuthController(service = defaultAuthService) {
  return {
    async register(req: Request, res: Response) {
      const user = await service.register(req.body);
      return sendSuccess(res, 201, { data: user });
    },

    async login(req: Request, res: Response) {
      const result = await service.login(req.body);
      return sendSuccess(res, 200, { data: result });
    },

    async refresh(req: Request, res: Response) {
      const { refreshToken } = req.body;
      const tokens = await service.refreshTokens(refreshToken);
      return sendSuccess(res, 200, { data: tokens });
    },

    async logout(req: Request, res: Response) {
      const userId = req.user?.userId;

      if (!userId) {
        throw new UnauthorizedException(ErrorMessages.UNAUTHORIZED);
      }

      const result = await service.logout(userId);
      return sendSuccess(res, 200, { data: result });
    },
  };
}

export const authController = createAuthController();