import { Prisma, type PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';
import { ConflictException } from '../errors/ConflictException.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { normalizeBlocks } from '../utils/normalizeBlocks.js';

import {
  AddSuitcaseVariantDTO,
  CreateSuitcaseModelDTO,
  SuitcaseQueryDTO,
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

    async findPaginated(query: SuitcaseQueryDTO = {}) {
      const rawPage = Number(query.page);
      const rawLimit = Number(query.limit);

      const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
      const limit =
        Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 12;
      const skip = (page - 1) * limit;

      const where: Prisma.SuitcaseModelWhereInput = {
        ...(query.category
          ? { category: { equals: query.category, mode: 'insensitive' } }
          : {}),
        ...(query.search
          ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { brand: { contains: query.search, mode: 'insensitive' } },
            ],
          }
          : {}),
        ...(query.color || query.size
          ? {
            variants: {
              some: {
                ...(query.color
                  ? { color: { equals: query.color, mode: 'insensitive' } }
                  : {}),
                ...(query.size
                  ? { size: { equals: query.size, mode: 'insensitive' } }
                  : {}),
              },
            },
          }
          : {}),
      };

      let orderBy: Prisma.SuitcaseModelOrderByWithRelationInput;
      switch (query.sort) {
        case 'title-asc':
          orderBy = { title: 'asc' };
          break;
        case 'title-desc':
          orderBy = { title: 'desc' };
          break;
        case 'brand-asc':
          orderBy = { brand: 'asc' };
          break;
        default:
          orderBy = { createdAt: 'desc' };
          break;
      }

      const [items, total] = await db.$transaction([
        db.suitcaseModel.findMany({
          where,
          orderBy,
          skip,
          take: limit,
          include: {
            variants: {
              include: { stock: true },
            },
          },
        }),
        db.suitcaseModel.count({ where }),
      ]);

      return { items, total, page, limit };
    },

    async findVariantsPaginated(query: SuitcaseQueryDTO = {}) {
      const rawPage = Number(query.page);
      const rawLimit = Number(query.limit);

      const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
      const limit =
        Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 12;
      const skip = (page - 1) * limit;

      const where: Prisma.SuitcaseVariantWhereInput = {
        ...(query.color
          ? { color: { equals: query.color, mode: 'insensitive' } }
          : {}),
        ...(query.size
          ? { size: { equals: query.size, mode: 'insensitive' } }
          : {}),
        ...((query.category || query.search)
          ? {
            model: {
              ...(query.category
                ? { category: { equals: query.category, mode: 'insensitive' } }
                : {}),
              ...(query.search
                ? {
                  OR: [
                    { title: { contains: query.search, mode: 'insensitive' } },
                    { brand: { contains: query.search, mode: 'insensitive' } },
                  ],
                }
                : {}),
            },
          }
          : {}),
      };

      let orderBy: Prisma.SuitcaseVariantOrderByWithRelationInput;
      switch (query.sort) {
        case 'price-low':
          orderBy = { price: 'asc' };
          break;
        case 'price-high':
          orderBy = { price: 'desc' };
          break;
        case 'popularity':
          orderBy = { popularity: 'desc' };
          break;
        case 'title-asc':
          orderBy = { model: { title: 'asc' } };
          break;
        case 'title-desc':
          orderBy = { model: { title: 'desc' } };
          break;
        case 'brand-asc':
          orderBy = { model: { brand: 'asc' } };
          break;
        default:
          orderBy = { model: { createdAt: 'desc' } };
          break;
      }

      const [items, total] = await db.$transaction([
        db.suitcaseVariant.findMany({
          where,
          orderBy,
          skip,
          take: limit,
          include: {
            model: true,
            stock: true,
          },
        }),
        db.suitcaseVariant.count({ where }),
      ]);

      return { items, total, page, limit };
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

    async findRandomVariantRecommendations(excludeModelId?: string, limit = 4) {
      const models = await db.suitcaseModel.findMany({
        where: excludeModelId ? { id: { not: excludeModelId } } : undefined,
        include: {
          variants: true,
        },
      });

      const modelsWithVariants = models.filter(
        (model) => Array.isArray(model.variants) && model.variants.length > 0
      );

      for (let i = modelsWithVariants.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [modelsWithVariants[i], modelsWithVariants[j]] = [
          modelsWithVariants[j],
          modelsWithVariants[i],
        ];
      }

      return modelsWithVariants.slice(0, limit).map((model) => {
        const randomIndex = Math.floor(Math.random() * model.variants.length);
        const chosenVariant = model.variants[randomIndex];

        return {
          ...chosenVariant,
          modelId: model.id,
          model: {
            id: model.id,
            title: model.title,
            description: model.description,
            brand: model.brand,
            category: model.category,
            mainImage: model.mainImage,
          },
        };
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