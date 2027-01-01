import type { Request, Response } from 'express';
import { BadRequestException } from '../errors/BadRequestException.js';

export function getParam(req: Request, res: Response, key: string): string {
  const validatedParams = res.locals.validated?.params as Record<string, unknown> | undefined;
  const raw = validatedParams?.[key] ?? req.params[key];

  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new BadRequestException(`Invalid ${key}`);
  }

  return raw;
}
