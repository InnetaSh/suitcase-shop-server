import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';

import { BadRequestException } from '../errors/BadRequestException.js';
import { CreateOrderDataDTO, UpdateOrderContactDTO } from '../types/order.types.js';

const orderInclude = {
  items: {
    include: {
      variant: {
        include: { model: true },
      },
    },
  },
};

function sortOrderItems<T extends { variantId: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));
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

        const sortedItems = sortOrderItems(items);

        for (const item of sortedItems) {
          const updatedCount = await tx.$executeRaw`
            UPDATE "stocks"
            SET "reserved" = "reserved" - ${item.quantity},
                "updatedAt" = NOW()
            WHERE "variantId" = ${item.variantId}
              AND "reserved" >= ${item.quantity}
          `;

          if (updatedCount === 0) {
            throw new BadRequestException(
              `Cannot release reserved stock for variant ${item.variantId}`,
            );
          }
        }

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

    async markOrderAsPaid(orderId: string, items: { variantId: string; quantity: number }[]) {
      return await db.$transaction(async (tx) => {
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

        const sortedItems = sortOrderItems(items);

        for (const item of sortedItems) {
          const updatedCount = await tx.$executeRaw`
            UPDATE "stocks"
            SET "inStock" = "inStock" - ${item.quantity},
                "reserved" = "reserved" - ${item.quantity},
                "updatedAt" = NOW()
            WHERE "variantId" = ${item.variantId}
              AND "reserved" >= ${item.quantity}
              AND "inStock" >= ${item.quantity}
          `;

          if (updatedCount === 0) {
            throw new BadRequestException(
              `Insufficient reserved stock for variant ${item.variantId}`,
            );
          }
        }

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
