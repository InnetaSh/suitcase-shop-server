import { Router } from 'express';
import { reviewController } from '../controllers/reviewController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  createReviewSchema,
  createReplySchema,
  updateReviewSchema,
} from '../validators/reviewValidator.js';

const router = Router();

router.get('/suitcase/:suitcaseId', reviewController.getBySuitcase);

router.post('/', authMiddleware, validate(createReviewSchema), reviewController.create);
router.post(
  '/:reviewId/replies',
  authMiddleware,
  validate(createReplySchema),
  reviewController.reply
);
router.patch(
  '/:reviewId',
  authMiddleware,
  validate(updateReviewSchema),
  reviewController.update
);
router.delete('/:reviewId', authMiddleware, reviewController.delete);

export default router;