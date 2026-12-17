import { orderRepository } from '../repositories/orderRepository.js';
import { suitcaseRepository } from '../repositories/suitcaseRepository.js';
import { stockService } from './stockService.js';
import { prisma } from '../lib/prisma.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { ForbiddenException } from '../errors/ForbiddenException.js';
import { NotFoundException } from '../errors/NotFoundException.js';
import { ErrorMessages } from '../constants/errorMessages.js';
import { UpdateOrderDataDTO, CreateOrderDTO } from '../types/order.types.js';

export const orderService = {
  async create(userId: string, dto: CreateOrderDTO) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Order must contain at least one item');
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const groupedQuantities = new Map<string, number>();
    for (const item of dto.items) {
      if (item.quantity <= 0) {
        throw new BadRequestException('Item quantity must be greater than 0');
      }
      groupedQuantities.set(
        item.variantId,
        (groupedQuantities.get(item.variantId) || 0) + item.quantity
      );
    }

    let totalPrice = 0;
    const validatedItems: { variantId: string; quantity: number; price: number }[] = [];

    for (const [variantId, totalQuantity] of groupedQuantities.entries()) {
      const variant = await suitcaseRepository.findVariantById(variantId);
      if (!variant) {
        throw new NotFoundException(`Suitcase variant with id ${variantId} not found`);
      }

      await stockService.getVariantStock(variantId, totalQuantity);

      totalPrice += variant.price * totalQuantity;

      validatedItems.push({
        variantId: variant.id,
        quantity: totalQuantity,
        price: variant.price,
      });
    }

    totalPrice = Math.round(totalPrice * 100) / 100;

    return await orderRepository.createOrder({
      userId,
      shippingAddress: dto.shippingAddress,
      phone: dto.phone,
      items: validatedItems,
      totalPrice,
    });
  },

  async getUserOrders(userId: string) {
    return await orderRepository.findByUserId(userId);
  },

 async getOrderById(id: string, requesterId: string, requesterRole: string) {
    const order = await orderRepository.findById(id);
    if (!order) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    if (order.userId !== requesterId && requesterRole !== 'ADMIN') {
      throw new ForbiddenException('Access denied to this order');
    }
    return order;
  },

  async update(id: string, userId: string, data: UpdateOrderDataDTO) {
    const existingOrder = await orderRepository.findById(id);

    if (!existingOrder) {
      throw new NotFoundException(ErrorMessages.ORDER_NOT_FOUND || 'Order not found');
    }

    if (existingOrder.userId !== userId) {
      throw new BadRequestException('You can only update your own orders');
    }

    if (existingOrder.status !== 'PENDING') {
      throw new BadRequestException('You can only update pending orders');
    }

    const allowedData: UpdateOrderDataDTO = {
      ...(data.shippingAddress !== undefined && { shippingAddress: data.shippingAddress }),
      ...(data.phone !== undefined && { phone: data.phone }),
    };

    return await orderRepository.update(id, allowedData);
  },

  async cancelOrder(orderId: string, userId: string) {
    const order = await orderRepository.findById(orderId);

    if (!order) {
      throw new NotFoundException(ErrorMessages.ORDER_NOT_FOUND || 'Order not found');
    }

    if (order.userId !== userId) {
      throw new BadRequestException('You can only cancel your own orders');
    }

    if (order.status !== 'PENDING') {
      throw new BadRequestException('You can only cancel pending (unpaid) orders');
    }

    return await orderRepository.cancelOrder(
      orderId,
      order.items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      }))
    );
  },
};