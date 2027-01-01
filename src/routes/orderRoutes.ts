import { Router } from 'express';
import { orderController as defaultOrderController } from '../controllers/orderController.js';
import { authMiddleware, requireRole } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  createOrderSchema,
  getOrdersQuerySchema,
  updateOrderSchema,
  updateOrderStatusSchema,
} from '../validators/orderValidator.js';
import { uuidParamSchema } from '../validators/commonValidator.js';

export function createOrderRouter(controller = defaultOrderController) {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    '/',
    requireRole('ADMIN'),
    validate(getOrdersQuerySchema, 'query'),
    controller.getAllOrders,
  );
  router.patch(
    '/:id/status',
    requireRole('ADMIN'),
    validate(uuidParamSchema, 'params'),
    validate(updateOrderStatusSchema),
    controller.updateOrderStatus,
  );

  router.post('/', validate(createOrderSchema), controller.createOrder);
  router.get('/my', controller.getUserOrders);
  router.get('/:id', validate(uuidParamSchema, 'params'), controller.findById);
  router.patch(
    '/:id',
    validate(uuidParamSchema, 'params'),
    validate(updateOrderSchema),
    controller.updateOrder,
  );
  router.patch('/:id/cancel', validate(uuidParamSchema, 'params'), controller.cancelOrder);
  router.patch('/:id/pay', validate(uuidParamSchema, 'params'), controller.payOrder);

  return router;
}

export default createOrderRouter();
