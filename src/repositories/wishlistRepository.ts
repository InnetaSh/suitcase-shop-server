import { prisma } from '../lib/prisma.js';

export const wishlistRepository = {
  async findByUserId(userId: string) {
    return await prisma.favorite.findMany({
      where: { userId },
      include: {
        suitcase: {
          include: {
            images: true,
            variants: {
              include: { stock: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findByUserAndSuitcase(userId: string, suitcaseId: string) {
    return await prisma.favorite.findUnique({
      where: {
        userId_suitcaseId: { userId, suitcaseId },
      },
    });
  },

  async add(userId: string, suitcaseId: string) {
    return await prisma.favorite.create({
      data: {
        userId,
        suitcaseId,
      },
      include: {
        suitcase: {
          include: { images: true, variants: { include: { stock: true } } },
        },
      },
    });
  },

  async remove(userId: string, suitcaseId: string) {
    return await prisma.favorite.delete({
      where: {
        userId_suitcaseId: { userId, suitcaseId },
      },
    });
  },
};