import { Request, Response, NextFunction } from 'express';
import { ZodType, ZodError } from 'zod';
import { sendError } from '../utils/apiResponse.js';

export type ValidateTarget = 'body' | 'params' | 'query';

export interface ValidatedRequestData {
  body?: unknown;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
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
        [target]: parsed as ValidatedRequestData[ValidateTarget],
      };

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.issues.map((err) => ({
          field: err.path.length > 0 ? err.path.join('.') : target,
          message: err.message,
        }));

        return sendError(res, 400, {
          message: 'Validation error',
          errors,
        });
      }

      next(error);
    }
  };
};
