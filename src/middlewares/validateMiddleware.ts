import { Request, Response, NextFunction } from 'express';
import { ZodType, ZodError } from 'zod';

export type ValidateTarget = 'body' | 'params' | 'query';

export interface ValidatedRequestData {
  body?: unknown;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
}

function formatZodError(error: ZodError) {
  return {
    status: 'error',
    message: 'Validation error',
    errors: error.issues.map((err) => ({
      field: err.path.join('.'),
      message: err.message,
    })),
  };
}

export const validate = (schema: ZodType, target: ValidateTarget = 'body') => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = await schema.parseAsync(req[target]);

      if (target === 'body') {
        req.body = parsed;
      }

      const current = (res.locals.validated ?? {}) as ValidatedRequestData;
      res.locals.validated = {
        ...current,
        [target]: parsed,
      };

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json(formatZodError(error));
      }
      next(error);
    }
  };
};