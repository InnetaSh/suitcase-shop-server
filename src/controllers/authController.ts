import type { Request, Response, CookieOptions, NextFunction } from 'express';
import { authService as defaultAuthService } from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function getRefreshCookieOptions(): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
  };
}

function getSessionMeta(req: Request) {
  return {
    userAgent: req.get('user-agent') ?? undefined,
    ip: req.ip,
  };
}

export function createAuthController(service = defaultAuthService) {
  return {
    async register(req: Request, res: Response) {
      const result = await service.register(req.body, getSessionMeta(req));

      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions()
      );

      return sendSuccess(res, 201, {
        data: {
          accessToken: result.accessToken,
          user: result.user,
        },
      });
    },

    async login(req: Request, res: Response) {
      const result = await service.login(req.body, getSessionMeta(req));

      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions()
      );

      return sendSuccess(res, 200, {
        data: {
          accessToken: result.accessToken,
          user: result.user,
        },
      });
    },

    async refresh(req: Request, res: Response) {
      const incomingRefreshToken =
        req.cookies?.[REFRESH_COOKIE_NAME] ?? req.body?.refreshToken;

      const tokens = await service.refreshTokens(
        incomingRefreshToken,
        getSessionMeta(req)
      );

      res.cookie(
        REFRESH_COOKIE_NAME,
        tokens.refreshToken,
        getRefreshCookieOptions()
      );

      return sendSuccess(res, 200, {
        data: {
          accessToken: tokens.accessToken,
        },
      });
    },

    async logout(req: Request, res: Response) {
      const incomingRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
      const result = await service.logout(incomingRefreshToken);

      const { maxAge: _maxAge, ...clearOptions } = getRefreshCookieOptions();
      res.clearCookie(REFRESH_COOKIE_NAME, clearOptions);

      return sendSuccess(res, 200, { data: result });
    },

    async getMe(req: Request, res: Response, next: NextFunction) {
      try {
        const userId = req.user?.userId;
        const user = await service.getCurrentUserById(userId as string);
        return sendSuccess(res, 200, { data: { user } });
      } catch (error) {
        next(error);
      }
    },

    async updateMe(req: Request, res: Response, next: NextFunction) {
      try {
        const userId = req.user!.userId;
        const { fullName, email, shippingAddress, phone } = req.body ?? {};

        const user = await service.updateUserInfo(userId, {
          fullName,
          email,
          shippingAddress,
          phone,
        });

        return sendSuccess(res, 200, { data: { user } });
      } catch (error) {
        next(error);
      }
    },
  };
}

export const authController = createAuthController();