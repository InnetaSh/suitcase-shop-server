import type { JwtPayload } from './auth.types.js';
import type { HttpLogger } from 'pino-http';

export interface ValidatedData {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      correlationId?: string;
      log?: HttpLogger['logger'];
    }
    interface Locals {
      validated?: ValidatedData;
      query?: unknown;
    }
  }
}
