import { prisma } from '../lib/prisma.js';
import { CreateOrderDataDTO, UpdateOrderDataDTO } from '../types/order.types.js';

export const orderRepository = {
  async createOrder(data: CreateOrderDataDTO) {
    return await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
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
        include: {
          items: {
            include: {
              variant: {
                include: { model: true },
              },
            },
          },
        },
      });

      for (const item of data.items) {
        await tx.stock.update({
          where: { variantId: item.variantId },
          data: {
            inStock: {
              decrement: item.quantity,
            },
          },
        });
      }

      return order;
    });
  },

  async findByUserId(userId: string) {
    return await prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          include: {
            variant: {
              include: { model: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findById(id: string) {
    return await prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            variant: {
              include: { model: true },
            },
          },
        },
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
      include: {
        items: {
          include: {
            variant: {
              include: { model: true },
            },
          },
        },
      },
    });
  },

  async cancelOrder(orderId: string, items: { variantId: string; quantity: number }[]) {
    return await prisma.$transaction(async (tx) => {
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

      return await tx.order.update({
        where: { id: orderId },
        data: { status: 'CANCELLED' },
        include: {
          items: {
            include: {
              variant: {
                include: { model: true },
              },
            },
          },
        },
      });
    });
  },
};