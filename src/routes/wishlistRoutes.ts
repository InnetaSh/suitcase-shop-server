import { Router } from 'express';
import { wishlistController } from '../controllers/wishlistController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.get('/', wishlistController.getFavorites);
router.post('/', wishlistController.addToFavorites);
router.delete('/:suitcaseId', wishlistController.removeFromFavorites);

export default router;