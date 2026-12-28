import { Router } from 'express';
import { orderController as defaultOrderController } from '../controllers/orderController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  createOrderSchema,
  updateOrderSchema,
} from '../validators/orderValidator.js';

export function createOrderRouter(controller = defaultOrderController) {
  const router = Router();

  router.use(authMiddleware);

  router.post('/', validate(createOrderSchema), controller.createOrder);
  router.get('/my', controller.getUserOrders);
  router.get('/:id', controller.findById);
  router.patch('/:id', validate(updateOrderSchema), controller.updateOrder);
  router.patch('/:id/cancel', controller.cancelOrder);

  return router;
}

export default createOrderRouter();