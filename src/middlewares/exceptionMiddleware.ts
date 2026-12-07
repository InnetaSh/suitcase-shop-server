import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import mongoose from 'mongoose';
import { BaseException } from '../errors/BaseException.js';

export const exceptionMiddleware = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error('🔥 Exception Caught:', err);

  if (err instanceof BaseException) {
    return res.status(err.statusCode).json({
      status: 'error',
      statusCode: err.statusCode,
      message: err.message,
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002':
        return res.status(409).json({
          status: 'error',
          statusCode: 409,
          message: 'Record with this unique value already exists',
        });

      case 'P2003':
        return res.status(409).json({
          status: 'error',
          statusCode: 409,
          message: 'Operation failed due to existing related records (foreign key constraint)',
        });

      case 'P2025':
        return res.status(404).json({
          status: 'error',
          statusCode: 404,
          message: 'Requested record not found',
        });
    }
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: err.message,
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: `Invalid format for field: ${err.path}`,
    });
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  return res.status(statusCode).json({
    status: 'error',
    statusCode,
    message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
};