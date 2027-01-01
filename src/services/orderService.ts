import { orderRepository as defaultOrderRepository } from '../repositories/orderRepository.js';
import { suitcaseRepository as defaultSuitcaseRepository } from '../repositories/suitcaseRepository.js';
import { authRepository as defaultAuthRepository } from '../repositories/authRepository.js';
import { stockService as defaultStockService } from './stockService.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { ForbiddenException } from '../errors/ForbiddenException.js';
import { NotFoundException } from '../errors/NotFoundException.js';
import { ErrorMessages } from '../constants/errorMessages.js';
import { UpdateOrderContactDTO, CreateOrderDTO } from '../types/order.types.js';
import { OrderStatus } from '@prisma/client';

export interface OrderServiceDeps {
  orderRepository: typeof defaultOrderRepository;
  suitcaseRepository: typeof defaultSuitcaseRepository;
  authRepository: typeof defaultAuthRepository;
  stockService: typeof defaultStockService;
}

const defaultDeps: OrderServiceDeps = {
  orderRepository: defaultOrderRepository,
  suitcaseRepository: defaultSuitcaseRepository,
  authRepository: defaultAuthRepository,
  stockService: defaultStockService,
};

const DISCOUNT_THRESHOLD = 3000;
const DISCOUNT_RATE = 0.1;
const SHIPPING_COST = 30;

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateOrderTotals(rawSubtotal: number) {
  const subtotal = roundMoney(Math.max(0, rawSubtotal));
  const discount = subtotal > DISCOUNT_THRESHOLD ? roundMoney(subtotal * DISCOUNT_RATE) : 0;
  const shippingCost = subtotal > 0 ? SHIPPING_COST : 0;
  const totalPrice = roundMoney(subtotal - discount + shippingCost);

  return {
    subtotal,
    discount,
    shippingCost,
    totalPrice,
  };
}

export function createOrderService(deps: OrderServiceDeps = defaultDeps) {
  const { orderRepository, suitcaseRepository, authRepository, stockService } = deps;

  async function getPendingOrderForActor(
    orderId: string,
    requesterId: string,
    requesterRole?: string,
    allowAdmin = false,
  ) {
    const order = await orderRepository.findById(orderId);

    if (!order) {
      throw new NotFoundException(ErrorMessages.ORDER_NOT_FOUND || 'Order not found');
    }

    const isOwner = order.userId === requesterId;
    const isAdmin = allowAdmin && requesterRole === 'ADMIN';

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException('Access denied to this order');
    }

    if (order.status !== 'PENDING') {
      throw new BadRequestException('Only pending orders can be modified');
    }

    return order;
  }

  return {
    async create(userId: string, dto: CreateOrderDTO) {
      if (!dto.items || dto.items.length === 0) {
        throw new BadRequestException('Order must contain at least one item');
      }

      const user = await authRepository.findById(userId);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      const profilePatch: { shippingAddress?: string; phone?: string } = {};

      if (!user.shippingAddress?.trim() && dto.shippingAddress) {
        profilePatch.shippingAddress = dto.shippingAddress.trim();
      }

      if (!user.phone?.trim() && dto.phone) {
        profilePatch.phone = dto.phone.trim();
      }

      if (Object.keys(profilePatch).length > 0) {
        await authRepository.updateUser(userId, profilePatch);
      }

      const groupedQuantities = new Map<string, number>();
      for (const item of dto.items) {
        if (item.quantity <= 0) {
          throw new BadRequestException('Item quantity must be greater than 0');
        }
        groupedQuantities.set(
          item.variantId,
          (groupedQuantities.get(item.variantId) || 0) + item.quantity,
        );
      }

      const variantIds = Array.from(groupedQuantities.keys());
      const [variants, stocks] = await Promise.all([
        suitcaseRepository.findVariantsByIds(variantIds),
        stockService.getStocksByVariantIds(variantIds),
      ]);

      const variantMap = new Map(variants.map((variant) => [variant.id, variant]));
      const stockMap = new Map(stocks.map((stock) => [stock.variantId, stock]));

      let subtotal = 0;
      const validatedItems: { variantId: string; quantity: number; price: number }[] = [];

      for (const [variantId, totalQuantity] of groupedQuantities.entries()) {
        const variant = variantMap.get(variantId);
        if (!variant) {
          throw new NotFoundException(`Suitcase variant with id ${variantId} not found`);
        }

        const stock = stockMap.get(variantId);
        if (!stock || stock.available < totalQuantity) {
          throw new BadRequestException(`Insufficient stock for variant ${variantId}`);
        }

        const unitPrice = Number(variant.price);
        subtotal += unitPrice * totalQuantity;

        validatedItems.push({
          variantId: variant.id,
          quantity: totalQuantity,
          price: unitPrice,
        });
      }

      const pricing = calculateOrderTotals(subtotal);

      const createdOrder = await orderRepository.createOrder({
        userId,
        shippingAddress: dto.shippingAddress,
        phone: dto.phone,
        items: validatedItems,
        subtotal: pricing.subtotal,
        discount: pricing.discount,
        shippingCost: pricing.shippingCost,
        totalPrice: pricing.totalPrice,
      });

      return {
        ...createdOrder,
        subtotal: pricing.subtotal,
        discount: pricing.discount,
        shippingCost: pricing.shippingCost,
        totalPrice: pricing.totalPrice,
      };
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

    async update(id: string, userId: string, data: UpdateOrderContactDTO) {
      await getPendingOrderForActor(id, userId);

      const allowedData: UpdateOrderContactDTO = {
        ...(data.shippingAddress !== undefined && { shippingAddress: data.shippingAddress }),
        ...(data.phone !== undefined && { phone: data.phone }),
      };

      return await orderRepository.update(id, allowedData);
    },

    async cancelOrder(orderId: string, userId: string, requesterRole?: string) {
      const order = await getPendingOrderForActor(orderId, userId, requesterRole, true);

      return await orderRepository.cancelOrder(
        orderId,
        order.items.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
        })),
      );
    },

    async payOrder(orderId: string, requesterId: string, requesterRole: string) {
      const order = await getPendingOrderForActor(orderId, requesterId, requesterRole, true);

      return await orderRepository.markOrderAsPaid(orderId);
    },

    async getAllOrders(query: { status?: OrderStatus; page: number; limit: number }) {
      const page = Math.max(1, query.page);
      const limit = Math.min(100, Math.max(1, query.limit));

      return await orderRepository.findAllPaginated({
        status: query.status,
        page,
        limit,
      });
    },

    async updateOrderStatus(orderId: string, status: OrderStatus) {
      const updated = await orderRepository.updateStatus(orderId, status);
      if (!updated) {
        throw new NotFoundException(ErrorMessages.ORDER_NOT_FOUND || 'Order not found');
      }
      return updated;
    },
  };
}

export const orderService = createOrderService();
