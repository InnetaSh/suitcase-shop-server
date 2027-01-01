import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';

import { BadRequestException } from '../errors/BadRequestException.js';

export function createStockRepository(db: PrismaClient = defaultPrisma) {
  return {
    async findByVariantId(variantId: string) {
      return await db.stock.findUnique({
        where: { variantId },
        include: {
          variant: {
            include: { model: true },
          },
        },
      });
    },

    async findManyByVariantIds(variantIds: string[]) {
      if (variantIds.length === 0) {
        return [];
      }

      return await db.stock.findMany({
        where: {
          variantId: { in: variantIds },
        },
        include: {
          variant: {
            include: { model: true },
          },
        },
      });
    },

    async createForVariant(variantId: string, inStock = 0, reserved = 0) {
      return await db.stock.create({
        data: { variantId, inStock, reserved },
      });
    },

    async incrementStock(variantId: string, quantity: number) {
      return await db.stock.update({
        where: { variantId },
        data: {
          inStock: { increment: quantity },
        },
      });
    },

    async decrementStock(variantId: string, quantity: number) {
      const updatedCount = await db.$executeRaw`
      UPDATE "stocks"
      SET "inStock" = "inStock" - ${quantity},
          "updatedAt" = NOW()
      WHERE "variantId" = ${variantId}
        AND ("inStock" - "reserved") >= ${quantity}
    `;

      if (updatedCount === 0) {
        throw new BadRequestException(`Insufficient available stock for variant ${variantId}`);
      }

      return await db.stock.findUnique({ where: { variantId } });
    },
  };
}
export const stockRepository = createStockRepository();
