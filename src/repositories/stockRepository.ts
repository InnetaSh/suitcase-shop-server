import { prisma } from '../lib/prisma.js';

export const stockRepository = {
  async findByVariantId(variantId: string) {
    return await prisma.stock.findUnique({
      where: { variantId },
      include: {
        variant: {
          include: {
            model: true,
          },
        },
      },
    });
  },

  async createForVariant(variantId: string, inStock = 0, reserved = 0) {
    return await prisma.stock.create({
      data: {
        variantId,
        inStock,
        reserved,
      },
    });
  },

  async incrementStock(variantId: string, quantity: number) {
    return await prisma.stock.update({
      where: { variantId },
      data: {
        inStock: {
          increment: quantity,
        },
      },
    });
  },

  async decrementStock(variantId: string, quantity: number) {
    return await prisma.stock.update({
      where: { variantId },
      data: {
        inStock: {
          decrement: quantity,
        },
      },
    });
  },

  async setStock(variantId: string, inStock: number, reserved?: number) {
    return await prisma.stock.update({
      where: { variantId },
      data: {
        inStock,
        ...(reserved !== undefined && { reserved }),
      },
    });
  },

  async deleteByVariantId(variantId: string) {
    return await prisma.stock.delete({
      where: { variantId },
    });
  },
};