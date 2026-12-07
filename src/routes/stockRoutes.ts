import { Router } from 'express';
import { stockController } from '../controllers/stockController.js';
import { authMiddleware, requireRole } from '../middlewares/authMiddleware.js';

const router = Router();

router.get('/variants/:variantId', stockController.getStockByVariant);

router.use(authMiddleware, requireRole('ADMIN'));

router.post('/variants/:variantId/add', stockController.addStock);

router.post('/variants/:variantId/remove', stockController.removeStock);

export default router;