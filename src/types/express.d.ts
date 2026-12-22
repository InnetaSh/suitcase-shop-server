import { JwtPayload } from './auth.types.js';

export interface ValidatedData {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
    interface Locals {
      validated?: ValidatedData;
      query?: unknown;
    }
  }
}