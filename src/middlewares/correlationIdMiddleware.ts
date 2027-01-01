import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";

const CORRELATION_ID_PATTERN = /^[a-zA-Z0-9._-]{1,128}$/;

function resolveCorrelationId(headerValue: string | string[] | undefined): string {
  if (typeof headerValue !== "string") {
    return randomUUID();
  }

  const normalized = headerValue.trim();
  if (!CORRELATION_ID_PATTERN.test(normalized)) {
    return randomUUID();
  }

  return normalized;
}

export const correlationIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const correlationId = resolveCorrelationId(req.headers["x-correlation-id"]);

  req.correlationId = correlationId;
  res.locals.correlationId = correlationId;
  res.setHeader("x-correlation-id", correlationId);

  next();
};