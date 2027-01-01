// src/utils/getValidatedQuery.ts
import type { Request, Response } from 'express';

type ValidatedLocals = {
  validated?: {
    query?: unknown;
  };
  query?: unknown;
};

export function getValidatedQuery<T>(req: Request, res: Response): T {
  const locals = res.locals as ValidatedLocals;
  return (locals.validated?.query ?? locals.query ?? req.query) as T;
}
