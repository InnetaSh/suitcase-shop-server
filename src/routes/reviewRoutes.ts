import { Router } from 'express';
import { reviewController as defaultReviewController } from '../controllers/reviewController.js';

import { authMiddleware } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  createReviewSchema,
  createReplySchema,
  updateReviewSchema,
} from '../validators/reviewValidator.js';
import { suitcaseIdParamSchema, reviewIdParamSchema } from '../validators/commonValidator.js';

export function createReviewRouter(controller = defaultReviewController) {
  const router = Router();

  router.get(
    '/suitcase/:suitcaseId',
    validate(suitcaseIdParamSchema, 'params'),
    controller.getBySuitcase,
  );

  router.post('/', authMiddleware, validate(createReviewSchema), controller.create);
  router.post(
    '/:reviewId/replies',
    authMiddleware,
    validate(reviewIdParamSchema, 'params'),
    validate(createReplySchema),
    controller.reply,
  );
  router.patch(
    '/:reviewId',
    authMiddleware,
    validate(reviewIdParamSchema, 'params'),
    validate(updateReviewSchema),
    controller.update,
  );
  router.delete(
    '/:reviewId',
    authMiddleware,
    validate(reviewIdParamSchema, 'params'),
    controller.delete,
  );

  return router;
}

export default createReviewRouter();
