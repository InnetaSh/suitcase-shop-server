import { Request, Response, NextFunction } from 'express';
import { orderService as defaultOrderService } from '../services/orderService.js';

import { UnauthorizedException } from '../errors/UnauthorizedException.js';
import { ErrorMessages } from '../constants/errorMessages.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { getParam } from '../utils/getParam.js';
import type { CreateOrderDTO, UpdateOrderDataDTO } from '../types/order.types.js';

function getAuthUser(req: Request) {
  if (!req.user) {
    throw new UnauthorizedException(ErrorMessages.UNAUTHORIZED);
  }
  return req.user;
}

export function createOrderController(service = defaultOrderService) {
  return {
    async getUserOrders(req: Request, res: Response, next: NextFunction) {
      try {
        const { userId } = getAuthUser(req);
        const result = await service.getUserOrders(userId);
        return sendSuccess(res, 200, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async findById(req: Request, res: Response, next: NextFunction) {
      try {
        const { userId, role } = getAuthUser(req);
        const id = getParam(req, res, 'id');
        const result = await service.getOrderById(id, userId, role);
        return sendSuccess(res, 200, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async createOrder(
      req: Request,
      res: Response,
      next: NextFunction
    ) {
      try {
        const { userId } = getAuthUser(req);
        const result = await service.create(userId, req.body);
        return sendSuccess(res, 201, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async updateOrder(
      req: Request<Record<string, string>, unknown, UpdateOrderDataDTO>,
      res: Response,
      next: NextFunction
    ) {
      try {
        const { userId } = getAuthUser(req);
        const id = getParam(req, res, 'id');
        const result = await service.update(id, userId, req.body);
        return sendSuccess(res, 200, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async cancelOrder(req: Request, res: Response, next: NextFunction) {
      try {
        const { userId, role } = getAuthUser(req);
        const id = getParam(req, res, 'id');
        const result = await service.cancelOrder(id, userId, role);
        return sendSuccess(res, 200, { data: result });
      } catch (error) {
        next(error);
      }
    },
  };
}

export const orderController = createOrderController();