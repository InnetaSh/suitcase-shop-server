import { prisma } from '../lib/prisma.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { CreateOrderDataDTO, UpdateOrderDataDTO } from '../types/order.types.js';

const orderInclude = {
  items: {
    include: {
      variant: {
        include: { model: true },
      },
    },
  },
};

export const orderRepository = {
  async createOrder(data: CreateOrderDataDTO) {
    return await prisma.$transaction(async (tx) => {
      for (const item of data.items) {
        const updated = await tx.stock.updateMany({
          where: {
            variantId: item.variantId,
            inStock: { gte: item.quantity },
          },
          data: {
            inStock: {
              decrement: item.quantity,
            },
          },
        });

        if (updated.count === 0) {
          throw new BadRequestException(`Insufficient stock for variant ${item.variantId}`);
        }
      }

      return await tx.order.create({
        data: {
          userId: data.userId,
          shippingAddress: data.shippingAddress,
          phone: data.phone,
          totalPrice: data.totalPrice,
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
    return await prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
    });
  },

  async findById(id: string) {
    return await prisma.order.findUnique({
      where: { id },
      include: {
        ...orderInclude,
        user: {
          select: { id: true, email: true, fullName: true },
        },
      },
    });
  },

  async update(id: string, data: UpdateOrderDataDTO) {
    return await prisma.order.update({
      where: { id },
      data: {
        ...(data.shippingAddress !== undefined && { shippingAddress: data.shippingAddress }),
        ...(data.phone !== undefined && { phone: data.phone }),
        ...(data.totalPrice !== undefined && { totalPrice: data.totalPrice }),
      },
      include: orderInclude,
    });
  },

  async cancelOrder(orderId: string, items: { variantId: string; quantity: number }[]) {
    return await prisma.$transaction(async (tx) => {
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

      for (const item of items) {
        await tx.stock.update({
          where: { variantId: item.variantId },
          data: {
            inStock: {
              increment: item.quantity,
            },
          },
        });
      }

      return await tx.order.findUnique({
        where: { id: orderId },
        include: orderInclude,
      });
    });
  },
};