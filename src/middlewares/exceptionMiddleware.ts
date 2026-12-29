import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import mongoose from 'mongoose';
import multer from 'multer';
import { env } from '../config/env.js';
import { BaseException } from '../errors/BaseException.js';
import { sendError } from '../utils/apiResponse.js';

interface HttpErrorLike {
  statusCode?: unknown;
  message?: unknown;
  stack?: unknown;
}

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

export const exceptionMiddleware = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const requestId =
    (res.locals as { correlationId?: string } | undefined)?.correlationId ??
    (req.headers['x-request-id'] as string | undefined);

  console.error('🔥 Exception Caught:', { requestId, err });

  if (err instanceof BaseException) {
    return sendError(res, err.statusCode, {
      message: err.message,
    });
  }

  if (err instanceof multer.MulterError) {
    const { statusCode, message } = getMulterErrorResponse(err);
    return sendError(res, statusCode, { message });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2000':
        return sendError(res, 400, {
          message: 'Input value is too long',
        });

      case 'P2002':
        return sendError(res, 409, {
          message: 'Record with this unique value already exists',
        });

      case 'P2003':
        return sendError(res, 409, {
          message: 'Operation failed due to existing related records (foreign key constraint)',
        });

      case 'P2023':
        return sendError(res, 400, {
          message: 'Invalid identifier format',
        });

      case 'P2025':
        return sendError(res, 404, {
          message: 'Requested record not found',
        });
    }
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return sendError(res, 400, {
      message:
        env.NODE_ENV === 'production'
          ? 'Validation error'
          : err.message,
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, {
      message: `Invalid format for field: ${err.path}`,
    });
  }

  const errObj = isHttpErrorLike(err) ? err : undefined;
  const statusCode =
    typeof errObj?.statusCode === 'number' ? errObj.statusCode : 500;
  const isProduction = env.NODE_ENV === 'production';
  const rawMessage =
    typeof errObj?.message === 'string' && errObj.message.length > 0
      ? errObj.message
      : 'Internal server error';
  const message =
    statusCode >= 500 && isProduction ? 'Internal server error' : rawMessage;
  const stack =
    env.NODE_ENV === 'development' && typeof errObj?.stack === 'string'
      ? errObj.stack
      : undefined;

  return sendError(res, statusCode, {
    message,
    stack,
  });
};