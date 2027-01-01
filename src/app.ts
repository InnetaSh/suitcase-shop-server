import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma as defaultPrisma } from './lib/prisma.js';
import { container as defaultContainer, type AppContainer } from './container.js';

import { createSuitcaseRouter } from './routes/suitcaseRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createReviewRouter } from './routes/reviewRoutes.js';
import { createOrderRouter } from './routes/orderRoutes.js';

import { correlationIdMiddleware } from './middlewares/correlationIdMiddleware.js';
import { requestLoggingMiddleware } from './middlewares/requestLoggingMiddleware.js';
import { exceptionMiddleware } from './middlewares/exceptionMiddleware.js';
import { apiLimiter } from './middlewares/rateLimiter.js';

import { ForbiddenException } from './errors/ForbiddenException.js';
import { sendSuccess, sendError } from './utils/apiResponse.js';

export interface AppDeps {
  db?: typeof defaultPrisma;
  container?: AppContainer;
  mongoReadyState?: () => number;
}

export function createApp(deps: AppDeps = {}): Express {
  const db = deps.db ?? defaultPrisma;
  const appContainer = deps.container ?? defaultContainer;
  const getMongoReadyState =
    deps.mongoReadyState ?? (() => mongoose.connection.readyState);

  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      hsts: env.NODE_ENV === 'production',
    })
  );

  app.use(correlationIdMiddleware);
  app.use(requestLoggingMiddleware);

  const envOrigins = env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const devOrigins =
    env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:3000', 'http://127.0.0.1:8080'];

  const allowedOrigins = Array.from(new Set([...envOrigins, ...devOrigins]));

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
      exposedHeaders: ['x-correlation-id'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', apiLimiter);

  app.use('/api/auth', createAuthRouter(appContainer.controllers.auth));
  app.use('/api/suitcases', createSuitcaseRouter(appContainer.controllers.suitcase));
  app.use('/api/reviews', createReviewRouter(appContainer.controllers.review));
  app.use('/api/orders', createOrderRouter(appContainer.controllers.order));

  app.get('/api/health', async (req: Request, res: Response) => {
    const mongoReady = getMongoReadyState() === 1;

    let postgresOk = false;
    try {
      await db.$queryRaw`SELECT 1`;
      postgresOk = true;
    } catch (error) {
      const log = req.log ?? logger;
      log.error(
        { err: error, correlationId: req.correlationId },
        'PostgreSQL healthcheck failed'
      );
    }

    const healthy = postgresOk && mongoReady;

    if (!healthy) {
      return sendError(res, 503, {
        message: 'Service unavailable: database connection failed',
        errors: [
          { field: 'postgres', message: postgresOk ? 'up' : 'down' },
          { field: 'mongodb', message: mongoReady ? 'up' : 'down' },
        ],
      });
    }

    return sendSuccess(res, 200, {
      message: 'Server is running and connected to PostgreSQL and MongoDB!',
      data: {
        services: {
          postgres: 'up',
          mongodb: 'up',
        },
      },
    });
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