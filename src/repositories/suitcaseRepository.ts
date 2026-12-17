import { prisma } from '../lib/prisma.js';
import {
  AddSuitcaseVariantDTO,
  CreateSuitcaseModelDTO,
  UpdateSuitcaseModelDTO,
  UpdateSuitcaseVariantDTO,
} from '../types/suitcase.types.js';

export const suitcaseRepository = {
  async findAll() {
    return await prisma.suitcaseModel.findMany({
      include: {
        variants: {
          include: { stock: true },
        },
      },
    });
  },

  async findById(id: string) {
    return await prisma.suitcaseModel.findUnique({
      where: { id },
      include: {
        variants: {
          include: { stock: true },
        },
      },
    });
  },

  async findVariantById(variantId: string) {
    return await prisma.suitcaseVariant.findUnique({
      where: { id: variantId },
      include: { stock: true, model: true },
    });
  },

  async findVariantBySku(sku: string) {
    return await prisma.suitcaseVariant.findUnique({
      where: { sku },
      include: { model: true, stock: true },
    });
  },

  async isImageUrlInUse(url: string): Promise<boolean> {
    const [modelMatch, variantMatch] = await Promise.all([
      prisma.suitcaseModel.findFirst({
        where: { mainImage: url },
        select: { id: true },
      }),
      prisma.suitcaseVariant.findFirst({
        where: {
          OR: [{ mainImage: url }, { gallery: { has: url } }],
        },
        select: { id: true },
      }),
    ]);

    return Boolean(modelMatch || variantMatch);
  },

  async create(data: CreateSuitcaseModelDTO) {
    return await prisma.suitcaseModel.create({
      data: {
        title: data.title,
        brand: data.brand,
        description: data.description,
        category: data.category,
        mainImage: data.mainImage ?? null,
        variants: {
          create: (data.variants ?? []).map((v) => ({
            sku: v.sku!,
            color: v.color,
            size: v.size,
            price: v.price,
            ...(v.rating !== undefined && { rating: v.rating }),
            ...(v.salesStatus !== undefined && { salesStatus: v.salesStatus }),
            ...(v.popularity !== undefined && { popularity: v.popularity }),
            ...(v.blocks !== undefined && { blocks: v.blocks }),
            mainImage: v.mainImage ?? null,
            gallery: v.gallery ?? [],
            stock: {
              create: {
                inStock: v.inStock ?? 0,
                reserved: v.reserved ?? 0,
              },
            },
          })),
        },
      },
      include: {
        variants: {
          include: { stock: true },
        },
      },
    });
  },

  async updateModel(id: string, data: UpdateSuitcaseModelDTO) {
    return await prisma.suitcaseModel.update({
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

  async addVariant(modelId: string, data: AddSuitcaseVariantDTO) {
    return await prisma.suitcaseVariant.create({
      data: {
        modelId,
        sku: data.sku!,
        color: data.color,
        size: data.size,
        price: data.price,
        ...(data.rating !== undefined && { rating: data.rating }),
        ...(data.salesStatus !== undefined && { salesStatus: data.salesStatus }),
        ...(data.popularity !== undefined && { popularity: data.popularity }),
        ...(data.blocks !== undefined && { blocks: data.blocks }),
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

  async updateVariant(variantId: string, data: UpdateSuitcaseVariantDTO) {
    const { inStock, reserved, ...variantData } = data;

    return await prisma.suitcaseVariant.update({
      where: { id: variantId },
      data: {
        ...variantData,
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

  async deleteVariant(variantId: string) {
    return await prisma.suitcaseVariant.delete({
      where: { id: variantId },
    });
  },

  async delete(id: string) {
    return await prisma.suitcaseModel.delete({
      where: { id },
    });
  },
};