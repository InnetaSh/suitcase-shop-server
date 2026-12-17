import { Router } from 'express';
import { orderController } from '../controllers/orderController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.post('/', orderController.createOrder);
router.get('/my', orderController.getUserOrders);
router.get('/:id', orderController.findById);
router.patch('/:id', orderController.updateOrder);
router.patch('/:id/cancel', orderController.cancelOrder);

export default router;