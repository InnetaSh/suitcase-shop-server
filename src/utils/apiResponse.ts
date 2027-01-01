import { Response } from 'express';

export interface ValidationFieldError {
  field: string;
  message: string;
}

export interface ApiResponseBody<T = unknown> {
  status: 'success' | 'error';
  statusCode: number;
  data?: T;
  message?: string;
  errors?: ValidationFieldError[];
  stack?: string;
  correlationId?: string;
}

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  payload: { data?: T; message?: string },
) {
  const body: ApiResponseBody<T> = {
    status: 'success',
    statusCode,
    ...(payload.data !== undefined && { data: payload.data }),
    ...(payload.message !== undefined && { message: payload.message }),
  };

  return res.status(statusCode).json(body);
}

export function sendError(
  res: Response,
  statusCode: number,
  payload: {
    message: string;
    errors?: ValidationFieldError[];
    stack?: string;
    correlationId?: string;
  },
) {
  const body: ApiResponseBody<never> = {
    status: 'error',
    statusCode,
    message: payload.message,
    ...(payload.errors !== undefined && { errors: payload.errors }),
    ...(payload.stack !== undefined && { stack: payload.stack }),
    ...(payload.correlationId !== undefined && { correlationId: payload.correlationId }),
  };

  return res.status(statusCode).json(body);
}
