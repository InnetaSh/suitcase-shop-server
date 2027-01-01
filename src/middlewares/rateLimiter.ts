import rateLimit from 'express-rate-limit';
import { sendError } from '../utils/apiResponse.js';

function createApiLimiter(windowMs: number, max: number, message: string) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      return sendError(res, 429, { message });
    },
  });
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;

export const authLimiter = createApiLimiter(
  FIFTEEN_MINUTES,
  10,
  'Too many login/register attempts, please try again after 15 minutes',
);

export const refreshLimiter = createApiLimiter(
  FIFTEEN_MINUTES,
  60,
  'Too many token refresh requests, please try again later',
);

export const apiLimiter = createApiLimiter(
  FIFTEEN_MINUTES,
  200,
  'Too many API requests, please try again later',
);
