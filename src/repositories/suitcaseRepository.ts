import { Prisma, type PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';
import { ConflictException } from '../errors/ConflictException.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { normalizeBlocks } from '../utils/normalizeBlocks.js';

import {
  AddSuitcaseVariantDTO,
  CreateSuitcaseModelDTO,
  UpdateSuitcaseModelDTO,
  UpdateSuitcaseVariantDTO,
} from '../types/suitcase.types.js';

type DbClient = PrismaClient | Prisma.TransactionClient;

function requireSku(sku: string | undefined, context: string): string {
  const normalized = sku?.trim();
  if (!normalized) {
    throw new BadRequestException(`SKU is required for ${context}`);
  }
  return normalized;
}

export function createSuitcaseRepository(db: PrismaClient = defaultPrisma) {
  return {
    async findAll() {
      return await db.suitcaseModel.findMany({
        include: {
          variants: {
            include: { stock: true },
          },
        },
      });
    },

    async findById(id: string) {
      return await db.suitcaseModel.findUnique({
        where: { id },
        include: {
          variants: {
            include: { stock: true },
          },
        },
      });
    },

    async findVariantById(variantId: string) {
      return await db.suitcaseVariant.findUnique({
        where: { id: variantId },
        include: { stock: true, model: true },
      });
    },

    async findVariantBySku(sku: string) {
      return await db.suitcaseVariant.findUnique({
        where: { sku },
        include: { model: true, stock: true },
      });
    },

    async findVariantsByIds(ids: string[]) {
      if (ids.length === 0) {
        return [];
      }

      return await db.suitcaseVariant.findMany({
        where: {
          id: { in: ids },
        },
        include: {
          model: true,
          stock: true,
        },
      });
    },

    async isImageUrlInUse(url: string): Promise<boolean> {
      const [modelMatch, variantMatch] = await Promise.all([
        db.suitcaseModel.findFirst({
          where: { mainImage: url },
          select: { id: true },
        }),
        db.suitcaseVariant.findFirst({
          where: {
            OR: [{ mainImage: url }, { gallery: { has: url } }],
          },
          select: { id: true },
        }),
      ]);

      return Boolean(modelMatch || variantMatch);
    },

    async create(data: CreateSuitcaseModelDTO, tx?: DbClient) {
      const client = tx ?? db;

      return await client.suitcaseModel.create({
        data: {
          title: data.title,
          brand: data.brand,
          description: data.description,
          category: data.category,
          mainImage: data.mainImage ?? null,
          variants: {
            create: (data.variants ?? []).map((v, index) => {
              const normalizedBlocks = normalizeBlocks(v.blocks);

              return {
                sku: requireSku(v.sku, `variant #${index + 1}`),
                color: v.color,
                size: v.size,
                price: v.price,
                ...(v.salesStatus !== undefined && { salesStatus: v.salesStatus }),
                ...(v.popularity !== undefined && { popularity: v.popularity }),
                ...(normalizedBlocks !== undefined && { blocks: normalizedBlocks }),
                mainImage: v.mainImage ?? null,
                gallery: v.gallery ?? [],
                stock: {
                  create: {
                    inStock: v.inStock ?? 0,
                    reserved: v.reserved ?? 0,
                  },
                },
              };
            }),
          },
        },
        include: {
          variants: {
            include: { stock: true },
          },
        },
      });
    },

    async updateModel(id: string, data: UpdateSuitcaseModelDTO, tx?: DbClient) {
      const client = tx ?? db;

      return await client.suitcaseModel.update({
        where: { id },
        data: {
          ...(data.title !== undefined && { title: data.title }),
          ...(data.brand !== undefined && { brand: data.brand }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.category !== undefined && { category: data.category }),
          ...(data.mainImage !== undefined && { mainImage: data.mainImage }),
        },
        include: {
          variants: {
            include: { stock: true },
          },
        },
      });
    },

    async addVariant(modelId: string, data: AddSuitcaseVariantDTO, tx?: DbClient) {
      const client = tx ?? db;
      const normalizedBlocks = normalizeBlocks(data.blocks);

      return await client.suitcaseVariant.create({
        data: {
          modelId,
          sku: requireSku(data.sku, 'new variant'),
          color: data.color,
          size: data.size,
          price: data.price,
          ...(data.salesStatus !== undefined && { salesStatus: data.salesStatus }),
          ...(data.popularity !== undefined && { popularity: data.popularity }),
          ...(normalizedBlocks !== undefined && { blocks: normalizedBlocks }),
          mainImage: data.mainImage ?? null,
          gallery: data.gallery ?? [],
          stock: {
            create: {
              inStock: data.inStock ?? 0,
              reserved: data.reserved ?? 0,
            },
          },
        },
        include: {
          stock: true,
          model: true,
        },
      });
    },

    async updateVariant(
      variantId: string,
      data: UpdateSuitcaseVariantDTO,
      tx?: DbClient
    ) {
      const client = tx ?? db;
      const { inStock, reserved, blocks, ...variantData } = data;
      const normalizedBlocks = normalizeBlocks(blocks);

      return await client.suitcaseVariant.update({
        where: { id: variantId },
        data: {
          ...variantData,
          ...(normalizedBlocks !== undefined && { blocks: normalizedBlocks }),
          ...(inStock !== undefined || reserved !== undefined
            ? {
                stock: {
                  upsert: {
                    create: {
                      inStock: inStock ?? 0,
                      reserved: reserved ?? 0,
                    },
                    update: {
                      ...(inStock !== undefined && { inStock }),
                      ...(reserved !== undefined && { reserved }),
                    },
                  },
                },
              }
            : {}),
        },
        include: {
          stock: true,
          model: true,
        },
      });
    },

    async deleteVariant(variantId: string, tx?: DbClient) {
      const client = tx ?? db;
      try {
        return await client.suitcaseVariant.delete({
          where: { id: variantId },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
          throw new ConflictException(
            'Cannot delete variant because it is referenced in existing orders. Set its stock to 0 or archive/hide it instead.'
          );
        }
        throw error;
      }
    },

    async delete(id: string, tx?: DbClient) {
      const client = tx ?? db;
      try {
        return await client.suitcaseModel.delete({
          where: { id },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
          throw new ConflictException(
            'Cannot delete suitcase because one of its variants is referenced in existing orders.'
          );
        }
        throw error;
      }
    },
  };
}

export const suitcaseRepository = createSuitcaseRepository();