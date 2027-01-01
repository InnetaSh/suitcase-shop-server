import { prisma } from './lib/prisma.js';
import { createOrderRepository } from './repositories/orderRepository.js';
import { createStockRepository } from './repositories/stockRepository.js';
import { createAuthRepository } from './repositories/authRepository.js';
import { createSuitcaseRepository } from './repositories/suitcaseRepository.js';
import { createReviewRepository } from './repositories/reviewRepository.js';
import { createCleanupJobRepository } from './repositories/cleanupJobRepository.js';

import { cloudinaryService } from './services/cloudinaryService.js';
import { createStockService } from './services/stockService.js';
import { createOrderService } from './services/orderService.js';
import { createSuitcaseService } from './services/suitcaseService.js';
import { createReviewService } from './services/reviewService.js';
import { createAuthService } from './services/authService.js';

import { createAuthController } from './controllers/authController.js';
import { createSuitcaseController } from './controllers/suitcaseController.js';
import { createReviewController } from './controllers/reviewController.js';
import { createOrderController } from './controllers/orderController.js';

import { createCleanupWorker } from './workers/cleanupWorker.js';

export function buildContainer(db = prisma) {
  const orderRepository = createOrderRepository(db);
  const stockRepository = createStockRepository(db);
  const suitcaseRepository = createSuitcaseRepository(db);
  const authRepository = createAuthRepository(db);
  const reviewRepository = createReviewRepository();
  const cleanupJobRepository = createCleanupJobRepository(db);

  const authService = createAuthService({ authRepository });
  const stockService = createStockService({ stockRepository, suitcaseRepository });
  const orderService = createOrderService({
    orderRepository,
    suitcaseRepository,
    authRepository,
    stockService,
  });
  const suitcaseService = createSuitcaseService({
    db,
    suitcaseRepository,
    reviewRepository,
    cloudinaryService,
    cleanupJobRepository,
  });
  const reviewService = createReviewService({
    reviewRepository,
    suitcaseRepository,
    authRepository,
  });

  const services = {
    orderService,
    stockService,
    suitcaseService,
    reviewService,
    authService,
  };

  const controllers = {
    auth: createAuthController(authService),
    suitcase: createSuitcaseController(suitcaseService),
    review: createReviewController(reviewService),
    order: createOrderController(orderService),
  };

  const cleanupWorker = createCleanupWorker({
    cleanupJobRepository,
    suitcaseRepository,
    reviewRepository,
    cloudinaryService,
  });

  return {
    services,
    controllers,
    workers: {
      cleanup: cleanupWorker,
    },
  };
}

export type AppContainer = ReturnType<typeof buildContainer>;
export const container = buildContainer();
