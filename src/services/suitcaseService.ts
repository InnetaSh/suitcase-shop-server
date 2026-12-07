import { Prisma } from '@prisma/client';
import { suitcaseRepository } from '../repositories/suitcaseRepository.js';
import {
  AddSuitcaseVariantDTO,
  CreateSuitcaseModelDTO,
  UpdateSuitcaseModelDTO,
  UpdateSuitcaseVariantDTO,
} from '../types/suitcase.types.js';
import { NotFoundException } from '../errors/NotFoundException.js';
import { ConflictException } from '../errors/ConflictException.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import { ErrorMessages } from '../constants/errorMessages.js';
import { generateSku } from '../utils/skuGenerator.js';
import { cloudinaryService, UploadableFile } from './cloudinaryService.js';

export const suitcaseService = {
  async getAllSuitcases() {
    return await suitcaseRepository.findAll();
  },

  async getSuitcaseById(id: string) {
    const existingSuitcase = await suitcaseRepository.findById(id);

    if (!existingSuitcase) {
      throw new NotFoundException(ErrorMessages.SUITCASE_NOT_FOUND);
    }

    return existingSuitcase;
  },

  async createSuitcase(data: CreateSuitcaseModelDTO, file?: UploadableFile) {
    const uploadedUrl = file
      ? await cloudinaryService.uploadImage(file, 'models')
      : null;

    const processedVariants = await Promise.all(
      (data.variants ?? []).map(async (variant) => {
        const sku = variant.sku || generateSku(data.title, variant.size, variant.color);

        const existingVariant = await suitcaseRepository.findVariantBySku(sku);
        if (existingVariant) {
          throw new ConflictException(`Suitcase variant with SKU ${sku} already exists`);
        }

        return {
          ...variant,
          sku,
          inStock: variant.inStock ?? 0,
          reserved: variant.reserved ?? 0,
        };
      })
    );

    try {
      return await suitcaseRepository.create({
        ...data,
        ...(uploadedUrl ? { mainImage: uploadedUrl } : {}),
        variants: processedVariants,
      });
    } catch (error) {
      if (uploadedUrl) {
        await cloudinaryService.deleteImage(uploadedUrl).catch(() => {});
      }
      throw error;
    }
  },

  async updateSuitcaseModel(
    id: string,
    data: UpdateSuitcaseModelDTO,
    file?: UploadableFile
  ) {
    const existingModel = await suitcaseRepository.findById(id);

    if (!existingModel) {
      throw new NotFoundException(ErrorMessages.SUITCASE_NOT_FOUND);
    }

    const oldMainUrl = existingModel.mainImage;
    const uploadedUrl = file
      ? await cloudinaryService.uploadImage(file, 'models')
      : null;

    try {
      const updated = await suitcaseRepository.updateModel(id, {
        ...data,
        ...(uploadedUrl ? { mainImage: uploadedUrl } : {}),
      });

      if (uploadedUrl && oldMainUrl && oldMainUrl !== uploadedUrl) {
        await cloudinaryService.deleteImage(oldMainUrl).catch(() => {});
      }

      return updated;
    } catch (error) {
      if (uploadedUrl) {
        await cloudinaryService.deleteImage(uploadedUrl).catch(() => {});
      }
      throw error;
    }
  },

  async addVariantToModel(
    modelId: string,
    data: AddSuitcaseVariantDTO,
    file?: UploadableFile
  ) {
    const existingModel = await suitcaseRepository.findById(modelId);

    if (!existingModel) {
      throw new NotFoundException(ErrorMessages.SUITCASE_NOT_FOUND);
    }

    const sku = data.sku || generateSku(existingModel.title, data.size, data.color);
    const existingVariant = await suitcaseRepository.findVariantBySku(sku);

    if (existingVariant) {
      throw new ConflictException(`Suitcase variant with SKU ${sku} already exists`);
    }

    const uploadedUrl = file
      ? await cloudinaryService.uploadImage(file, 'variants')
      : null;

    try {
      return await suitcaseRepository.addVariant(modelId, {
        ...data,
        ...(uploadedUrl ? { mainImage: uploadedUrl } : {}),
        sku,
        inStock: data.inStock ?? 0,
        reserved: data.reserved ?? 0,
      });
    } catch (error) {
      if (uploadedUrl) {
        await cloudinaryService.deleteImage(uploadedUrl).catch(() => {});
      }
      throw error;
    }
  },

  async removeVariantFromModel(modelId: string, variantId: string) {
    const existingModel = await suitcaseRepository.findById(modelId);

    if (!existingModel) {
      throw new NotFoundException(ErrorMessages.SUITCASE_NOT_FOUND);
    }

    const variant = await suitcaseRepository.findVariantById(variantId);

    if (!variant) {
      throw new NotFoundException(`Suitcase variant with id ${variantId} not found`);
    }

    if (variant.modelId !== modelId) {
      throw new BadRequestException('Variant does not belong to the specified suitcase model');
    }

    const urlsToDelete = new Set<string>();
    if (variant.mainImage) {
      urlsToDelete.add(variant.mainImage);
    }
    for (const url of variant.gallery ?? []) {
      if (url) {
        urlsToDelete.add(url);
      }
    }

    try {
      const deleted = await suitcaseRepository.deleteVariant(variantId);

      await Promise.allSettled(
        Array.from(urlsToDelete).map((url) => cloudinaryService.deleteImage(url))
      );

      return deleted;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictException(
          'Cannot delete variant because it is referenced in existing orders. Set its stock to 0 or archive/hide it instead.'
        );
      }
      throw error;
    }
  },

  async updateVariantOfModel(
    modelId: string,
    variantId: string,
    data: UpdateSuitcaseVariantDTO,
    file?: UploadableFile
  ) {
    const existingModel = await suitcaseRepository.findById(modelId);
    if (!existingModel) {
      throw new NotFoundException(ErrorMessages.SUITCASE_NOT_FOUND);
    }

    const variant = await suitcaseRepository.findVariantById(variantId);
    if (!variant) {
      throw new NotFoundException(`Suitcase variant with id ${variantId} not found`);
    }

    if (variant.modelId !== modelId) {
      throw new BadRequestException('Variant does not belong to the specified suitcase model');
    }

    if (data.color || data.size) {
      const newColor = data.color || variant.color;
      const newSize = data.size || variant.size;
      const generatedSku = generateSku(existingModel.title, newSize, newColor);

      const existingSkuVariant = await suitcaseRepository.findVariantBySku(generatedSku);
      if (existingSkuVariant && existingSkuVariant.id !== variantId) {
        throw new ConflictException(`Suitcase variant with SKU ${generatedSku} already exists`);
      }
    }

    const oldMainUrl = variant.mainImage;
    const uploadedUrl = file
      ? await cloudinaryService.uploadImage(file, 'variants')
      : null;

    try {
      const updated = await suitcaseRepository.updateVariant(variantId, {
        ...data,
        ...(uploadedUrl ? { mainImage: uploadedUrl } : {}),
      });

      if (uploadedUrl && oldMainUrl && oldMainUrl !== uploadedUrl) {
        await cloudinaryService.deleteImage(oldMainUrl).catch(() => {});
      }

      return updated;
    } catch (error) {
      if (uploadedUrl) {
        await cloudinaryService.deleteImage(uploadedUrl).catch(() => {});
      }
      throw error;
    }
  },

  async deleteSuitcase(id: string) {
    const existingSuitcase = await suitcaseRepository.findById(id);

    if (!existingSuitcase) {
      throw new NotFoundException(ErrorMessages.SUITCASE_NOT_FOUND);
    }

    const urlsToDelete = new Set<string>();
    if (existingSuitcase.mainImage) {
      urlsToDelete.add(existingSuitcase.mainImage);
    }
    for (const variant of existingSuitcase.variants ?? []) {
      if (variant.mainImage) {
        urlsToDelete.add(variant.mainImage);
      }
      for (const url of variant.gallery ?? []) {
        if (url) {
          urlsToDelete.add(url);
        }
      }
    }

    const deletedSuitcase = await suitcaseRepository.delete(id);

    await Promise.allSettled(
      Array.from(urlsToDelete).map((url) => cloudinaryService.deleteImage(url))
    );

    return deletedSuitcase;
  },
};