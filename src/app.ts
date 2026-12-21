import express, { Express, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { prisma as defaultPrisma } from './lib/prisma.js';
import { container as defaultContainer, type AppContainer } from './container.js';

import { createSuitcaseRouter } from './routes/suitcaseRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createReviewRouter } from './routes/reviewRoutes.js';
import { createOrderRouter } from './routes/order.routes.js';

import { correlationIdMiddleware } from './middlewares/correlationIdMiddleware.js';
import { requestLoggingMiddleware } from './middlewares/requestLoggingMiddleware.js';
import { exceptionMiddleware } from './middlewares/exceptionMiddleware.js';
import { authLimiter } from './middlewares/rateLimiter.js';

import { ForbiddenException } from './errors/ForbiddenException.js';
import { sendSuccess, sendError } from './utils/apiResponse.js';

export interface AppDeps {
  db?: typeof defaultPrisma;
  container?: AppContainer;
}

export function createApp(deps: AppDeps = {}): Express {
  const db = deps.db ?? defaultPrisma;
  const appContainer = deps.container ?? defaultContainer;

  const app = express();

  const allowedOrigins = Array.from(
    new Set([
      ...env.CORS_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
      'http://localhost:3000',
      'http://127.0.0.1:8080',
    ])
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new ForbiddenException('Not allowed by CORS'));
        }
      },
      credentials: true,
    })
  );

  app.use(express.json());

  app.use(correlationIdMiddleware);
  app.use(requestLoggingMiddleware);

  app.use('/api/auth', authLimiter, createAuthRouter(appContainer.controllers.auth));
  app.use('/api/suitcases', createSuitcaseRouter(appContainer.controllers.suitcase));
  app.use('/api/reviews', createReviewRouter(appContainer.controllers.review));
  app.use('/api/orders', createOrderRouter(appContainer.controllers.order));

  app.get('/api/health', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      await db.$queryRaw`SELECT 1`;
      return sendSuccess(res, 200, {
        message: 'Server is running and connected to PostgreSQL database!',
      });
    } catch (error) {
      console.error('Database connection error:', error);
      next(error);
    }
  });

  app.use((_req: Request, res: Response) => {
    return sendError(res, 404, {
      message: 'Route not found',
    });
  });

  app.use(exceptionMiddleware);

  return app;
}

export const app = createApp();