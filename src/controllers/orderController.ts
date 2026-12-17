import { Response, NextFunction } from 'express';
import { orderService } from '../services/orderService.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { UnauthorizedException } from '../errors/UnauthorizedException.js';
import { ErrorMessages } from '../constants/errorMessages.js';

function getAuthUser(req: AuthenticatedRequest) {
  if (!req.user) {
    throw new UnauthorizedException(ErrorMessages.UNAUTHORIZED);
  }
  return req.user;
}

export const orderController = {
  async getUserOrders(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = getAuthUser(req);
      const orders = await orderService.getUserOrders(userId);
      res.status(200).json({ status: 'success', data: orders });
    } catch (error) {
      next(error);
    }
  },

  async findById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { userId, role } = getAuthUser(req);
    const { id } = req.params;
    const order = await orderService.getOrderById(id as string, userId, role);
    res.status(200).json({ status: 'success', data: order });
  } catch (error) {
    next(error);
  }
},

  async createOrder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = getAuthUser(req);
      const newOrder = await orderService.create(userId, req.body);
      res.status(201).json({ status: 'success', data: newOrder });
    } catch (error) {
      next(error);
    }
  },

  async updateOrder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = getAuthUser(req);
      const { id } = req.params;
      const updatedOrder = await orderService.update(id as string, userId, req.body);
      res.status(200).json({ status: 'success', data: updatedOrder });
    } catch (error) {
      next(error);
    }
  },

  async cancelOrder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = getAuthUser(req);
      const { id } = req.params;
      const cancelledOrder = await orderService.cancelOrder(id as string, userId);
      res.status(200).json({ status: 'success', data: cancelledOrder });
    } catch (error) {
      next(error);
    }
  },
};