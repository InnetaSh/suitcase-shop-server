import type { OrderStatus, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';

import { BadRequestException } from '../errors/BadRequestException.js';
import { CreateOrderDataDTO, UpdateOrderContactDTO } from '../types/order.types.js';

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['PAID', 'CANCELLED'],
  PAID: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const orderInclude = {
  items: {
    include: {
      variant: {
        include: { model: true },
      },
    },
  },
};

type StockTx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

function sortOrderItems<T extends { variantId: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));
}

async function applyStockTransition(
  tx: StockTx,
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
  items: readonly { variantId: string; quantity: number }[],
) {
  const sortedItems = sortOrderItems(items);

  if (fromStatus === 'PENDING' && toStatus === 'PAID') {
    for (const item of sortedItems) {
      const updated = await tx.$executeRaw`
        UPDATE "stocks"
        SET "inStock" = "inStock" - ${item.quantity},
            "reserved" = "reserved" - ${item.quantity},
            "updatedAt" = NOW()
        WHERE "variantId" = ${item.variantId}
          AND "reserved" >= ${item.quantity}
          AND "inStock" >= ${item.quantity}
      `;
      if (updated === 0) {
        throw new BadRequestException(
          `Insufficient reserved stock for variant ${item.variantId}`,
        );
      }
    }
  } else if (fromStatus === 'PENDING' && toStatus === 'CANCELLED') {
    for (const item of sortedItems) {
      const updated = await tx.$executeRaw`
        UPDATE "stocks"
        SET "reserved" = "reserved" - ${item.quantity},
            "updatedAt" = NOW()
        WHERE "variantId" = ${item.variantId}
          AND "reserved" >= ${item.quantity}
      `;
      if (updated === 0) {
        throw new BadRequestException(
          `Cannot release reserved stock for variant ${item.variantId}`,
        );
      }
    }
  } else if (fromStatus === 'PAID' && toStatus === 'CANCELLED') {
    for (const item of sortedItems) {
      await tx.$executeRaw`
        UPDATE "stocks"
        SET "inStock" = "inStock" + ${item.quantity},
            "updatedAt" = NOW()
        WHERE "variantId" = ${item.variantId}
      `;
    }
  }
}

export function createOrderRepository(db: PrismaClient = defaultPrisma) {
  return {
    async createOrder(data: CreateOrderDataDTO) {
      return await db.$transaction(async (tx) => {
        const sortedItems = sortOrderItems(data.items);

        for (const item of sortedItems) {
          const updatedCount = await tx.$executeRaw`
            UPDATE "stocks"
            SET "reserved" = "reserved" + ${item.quantity},
                "updatedAt" = NOW()
            WHERE "variantId" = ${item.variantId}
              AND ("inStock" - "reserved") >= ${item.quantity}
          `;

          if (updatedCount === 0) {
            throw new BadRequestException(`Insufficient stock for variant ${item.variantId}`);
          }
        }

        return await tx.order.create({
          data: {
            userId: data.userId,
            shippingAddress: data.shippingAddress,
            phone: data.phone,
            totalPrice: data.totalPrice,
            subtotal: data.subtotal,
            discount: data.discount,
            shippingCost: data.shippingCost,
            status: 'PENDING',
            items: {
              create: data.items.map((item) => ({
                variantId: item.variantId,
                quantity: item.quantity,
                price: item.price,
              })),
            },
          },
          include: orderInclude,
        });
      });
    },

    async findByUserId(userId: string) {
      return await db.order.findMany({
        where: { userId },
        include: orderInclude,
        orderBy: { createdAt: 'desc' },
      });
    },

    async findById(id: string) {
      return await db.order.findUnique({
        where: { id },
        include: {
          ...orderInclude,
          user: {
            select: { id: true, email: true, fullName: true },
          },
        },
      });
    },

    async findAllPaginated(params: { status?: OrderStatus; page: number; limit: number }) {
      const where = params.status ? { status: params.status } : {};
      const skip = (params.page - 1) * params.limit;

      const [items, total] = await Promise.all([
        db.order.findMany({
          where,
          include: {
            ...orderInclude,
            user: {
              select: { id: true, email: true, fullName: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: params.limit,
        }),
        db.order.count({ where }),
      ]);

      return {
        items,
        pagination: {
          page: params.page,
          limit: params.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / params.limit)),
        },
      };
    },

    async updateStatus(orderId: string, nextStatus: OrderStatus) {
      return await db.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: {
            ...orderInclude,
            user: {
              select: { id: true, email: true, fullName: true },
            },
          },
        });

        if (!order) {
          return null;
        }

        if (order.status === nextStatus) {
          return order;
        }

        if (!ALLOWED_ORDER_TRANSITIONS[order.status].includes(nextStatus)) {
          throw new BadRequestException(
            `Cannot transition order from ${order.status} to ${nextStatus}`,
          );
        }

        await applyStockTransition(tx, order.status, nextStatus, order.items);

        return await tx.order.update({
          where: { id: orderId },
          data: { status: nextStatus },
          include: {
            ...orderInclude,
            user: {
              select: { id: true, email: true, fullName: true },
            },
          },
        });
      });
    },

    async update(id: string, data: UpdateOrderContactDTO) {
      return await db.order.update({
        where: { id },
        data: {
          ...(data.shippingAddress !== undefined && { shippingAddress: data.shippingAddress }),
          ...(data.phone !== undefined && { phone: data.phone }),
        },
        include: orderInclude,
      });
    },

    async cancelOrder(orderId: string, items: { variantId: string; quantity: number }[]) {
      return await db.$transaction(async (tx) => {
        const updatedOrder = await tx.order.updateMany({
          where: {
            id: orderId,
            status: 'PENDING',
          },
          data: {
            status: 'CANCELLED',
          },
        });

        if (updatedOrder.count === 0) {
          throw new BadRequestException('Order cannot be cancelled');
        }

        await applyStockTransition(tx, 'PENDING', 'CANCELLED', items);

        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: orderInclude,
        });

        if (!order) {
          throw new BadRequestException('Order not found after cancellation');
        }

        return order;
      });
    },

    async markOrderAsPaid(orderId: string) {
      return await db.$transaction(async (tx) => {
        const items = await tx.orderItem.findMany({
          where: { orderId },
          select: { variantId: true, quantity: true },
        });

        if (items.length === 0) {
          throw new BadRequestException('Order not found or has no items');
        }

        const updatedOrder = await tx.order.updateMany({
          where: {
            id: orderId,
            status: 'PENDING',
          },
          data: {
            status: 'PAID',
          },
        });

        if (updatedOrder.count === 0) {
          throw new BadRequestException('Order cannot be marked as paid');
        }

        await applyStockTransition(tx, 'PENDING', 'PAID', items);

        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: orderInclude,
        });

        if (!order) {
          throw new BadRequestException('Order not found after payment');
        }

        return order;
      });
    },
  };
}

export const orderRepository = createOrderRepository();