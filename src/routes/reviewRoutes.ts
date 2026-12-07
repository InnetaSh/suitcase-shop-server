import { Router } from 'express';
import { reviewController } from '../controllers/reviewController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.get('/suitcase/:suitcaseId', reviewController.getBySuitcase);

router.use(authMiddleware);

router.post('/', reviewController.create);
router.patch('/:reviewId', reviewController.update);
router.delete('/:reviewId', reviewController.delete);

export default router;