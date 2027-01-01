import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import mongoose from 'mongoose';
import multer from 'multer';
import { env } from '../config/env.js';
import { BaseException } from '../errors/BaseException.js';
import { logger } from '../lib/logger.js';
import { sendError } from '../utils/apiResponse.js';

interface HttpErrorLike {
  statusCode?: unknown;
  status?: unknown;
  message?: unknown;
  stack?: unknown;
}

const KNOWN_PRISMA_4XX_CODES = new Set([
  'P2000',
  'P2002',
  'P2003',
  'P2023',
  'P2025',
]);

function isHttpErrorLike(err: unknown): err is HttpErrorLike {
  return typeof err === 'object' && err !== null;
}

function getMulterErrorResponse(err: multer.MulterError) {
  switch (err.code) {
    case 'LIMIT_FILE_SIZE':
      return {
        statusCode: 413,
        message: 'Uploaded file is too large',
      };
    case 'LIMIT_FILE_COUNT':
    case 'LIMIT_UNEXPECTED_FILE':
    case 'LIMIT_PART_COUNT':
    case 'LIMIT_FIELD_KEY':
    case 'LIMIT_FIELD_VALUE':
    case 'LIMIT_FIELD_COUNT':
      return {
        statusCode: 400,
        message: `File upload error (${err.code})`,
      };
    default:
      return {
        statusCode: 400,
        message: err.message || 'Invalid multipart upload',
      };
  }
}

function resolveError(err: unknown): {
  statusCode: number;
  message: string;
  isExpected4xx: boolean;
  errCode?: string;
} {
  if (err instanceof BaseException) {
    return {
      statusCode: err.statusCode,
      message: err.message,
      isExpected4xx: err.statusCode >= 400 && err.statusCode < 500,
    };
  }

  if (err instanceof multer.MulterError) {
    const mapped = getMulterErrorResponse(err);
    return { ...mapped, isExpected4xx: true, errCode: err.code };
  }

  if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    KNOWN_PRISMA_4XX_CODES.has(err.code)
  ) {
    switch (err.code) {
      case 'P2000':
        return {
          statusCode: 400,
          message: 'Input value is too long',
          isExpected4xx: true,
          errCode: err.code,
        };
      case 'P2002':
        return {
          statusCode: 409,
          message: 'Record with this unique value already exists',
          isExpected4xx: true,
          errCode: err.code,
        };
      case 'P2003':
        return {
          statusCode: 409,
          message:
            'Operation failed due to existing related records (foreign key constraint)',
          isExpected4xx: true,
          errCode: err.code,
        };
      case 'P2023':
        return {
          statusCode: 400,
          message: 'Invalid identifier format',
          isExpected4xx: true,
          errCode: err.code,
        };
      case 'P2025':
        return {
          statusCode: 404,
          message: 'Requested record not found',
          isExpected4xx: true,
          errCode: err.code,
        };
    }
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return {
      statusCode: 400,
      message: env.NODE_ENV === 'production' ? 'Validation error' : err.message,
      isExpected4xx: true,
    };
  }

  if (err instanceof mongoose.Error.CastError) {
    return {
      statusCode: 400,
      message: `Invalid format for field: ${err.path}`,
      isExpected4xx: true,
    };
  }

  const errObj = isHttpErrorLike(err) ? err : undefined;
  const rawStatus =
    typeof errObj?.statusCode === 'number'
      ? errObj.statusCode
      : typeof errObj?.status === 'number'
        ? errObj.status
        : 500;
  const rawMessage =
    typeof errObj?.message === 'string' && errObj.message.length > 0
      ? errObj.message
      : 'Internal server error';

  const isExpected4xx = rawStatus >= 400 && rawStatus < 500;
  const message =
    rawStatus >= 500 && env.NODE_ENV === 'production'
      ? 'Internal server error'
      : rawMessage;

  return { statusCode: rawStatus, message, isExpected4xx };
}

export const exceptionMiddleware = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) => {
  const correlationId =
    req.correlationId ??
    (res.locals as { correlationId?: string } | undefined)?.correlationId;
  const log = req.log ?? logger;
  const { statusCode, message, isExpected4xx, errCode } = resolveError(err);

  const errObj = isHttpErrorLike(err) ? err : undefined;
  const stack =
    env.NODE_ENV === 'development' && typeof errObj?.stack === 'string'
      ? errObj.stack
      : undefined;

  const payload = {
    correlationId,
    statusCode,
    ...(errCode ? { errCode } : {}),
    ...(isExpected4xx ? { errorMessage: message } : { err }),
  };

  if (isExpected4xx) {
    log.warn(payload, `Handled ${statusCode} error`);
  } else {
    log.error(payload, `Unhandled ${statusCode} error`);
  }

  return sendError(res, statusCode, {
    message,
    stack,
    correlationId,
  });
};