import { logger } from '../lib/logger.js';
import { suitcaseRepository as defaultSuitcaseRepository } from '../repositories/suitcaseRepository.js';
import { reviewRepository as defaultReviewRepository } from '../repositories/reviewRepository.js';
import {
  cloudinaryService as defaultCloudinaryService,
  UploadableFile,
} from './cloudinaryService.js';

import { CleanupJobType, Prisma, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';
import {
  cleanupJobRepository as defaultCleanupJobRepo,
  EnqueueCleanupJobInput,
} from '../repositories/cleanupJobRepository.js';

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
import { generateSlug, withSlugSuffix } from '../utils/slugGenerator.js';

import type { GalleryPlanItem, SuitcaseQueryDTO } from '../types/suitcase.types.js';
import { isSlugUniqueConflict } from '../utils/prismaErrors.js';

export interface SuitcaseServiceDeps {
  db?: PrismaClient;
  suitcaseRepository: typeof defaultSuitcaseRepository;
  reviewRepository: typeof defaultReviewRepository;
  cloudinaryService: typeof defaultCloudinaryService;
  cleanupJobRepository?: typeof defaultCleanupJobRepo;
}

const defaultDeps: SuitcaseServiceDeps = {
  db: defaultPrisma,
  suitcaseRepository: defaultSuitcaseRepository,
  reviewRepository: defaultReviewRepository,
  cloudinaryService: defaultCloudinaryService,
  cleanupJobRepository: defaultCleanupJobRepo,
};

function logCleanupError(context: string, error: unknown) {
  logger.error({ err: error, context }, 'Failed to cleanup Cloudinary image');
}

export function createSuitcaseService(deps: SuitcaseServiceDeps = defaultDeps) {
  const { suitcaseRepository, reviewRepository, cloudinaryService } = deps;

  const db = deps.db ?? defaultPrisma;
  const cleanupJobRepo = deps.cleanupJobRepository ?? defaultCleanupJobRepo;

  return {
    async attachRatings<T extends { id: string | number }>(suitcases: T[]) {
      const ids = suitcases.map((item) => String(item.id));
      const statsBySuitcaseId = await reviewRepository.getRatingStatsBySuitcaseIds(ids);

      return suitcases.map((suitcase) => {
        const stats = statsBySuitcaseId.get(String(suitcase.id)) ?? {
          rating: 0,
          reviewsCount: 0,
        };

        return {
          ...suitcase,
          rating: stats.rating,
          reviewsCount: stats.reviewsCount,
        };
      });
    },

    async attachVariantRatings<T extends { id: string; modelId: string }>(variants: T[]) {
      if (variants.length === 0) {
        return [];
      }

      const modelIds = Array.from(new Set(variants.map((variant) => String(variant.modelId))));

      try {
        const statsByModelId = await reviewRepository.getRatingStatsBySuitcaseIds(modelIds);

        return variants.map((variant) => {
          const stats = statsByModelId.get(String(variant.modelId)) ?? {
            rating: 0,
            reviewsCount: 0,
          };

          return {
            ...variant,
            rating: stats.rating,
            reviewsCount: stats.reviewsCount,
          };
        });
      } catch (error) {
       logger.error(
          { err: error, modelIdsCount: modelIds.length },
          '[attachVariantRatings] Failed to load review stats'
        );
        
        return variants.map((variant) => ({
          ...variant,
          
          rating: 0,
          reviewsCount: 0,
        }));
      }
    },

    async getFilteredSuitcases(query: SuitcaseQueryDTO) {
      const { items, total, page, limit } = await suitcaseRepository.findVariantsPaginated(query);
      let enriched = await this.attachVariantRatings(items);

      if (query.sort === 'rating') {
        enriched = [...enriched].sort((a, b) => b.rating - a.rating);
      }

      return {
        items: enriched,
        meta: {
          page,
          limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        },
      };
    },

    async getSuitcaseById(id: string) {
      const existingSuitcase = await suitcaseRepository.findById(id);

      if (!existingSuitcase) {
        throw new NotFoundException(ErrorMessages.SUITCASE_NOT_FOUND);
      }

      const statsMap = await reviewRepository.getRatingStatsBySuitcaseIds([String(id)]);
      const stats = statsMap.get(String(id)) ?? {
        rating: 0,
        reviewsCount: 0,
      };

      return {
        ...existingSuitcase,
        rating: stats.rating,
        reviewsCount: stats.reviewsCount,
      };
    },

    async findVariantTitleById(variantId: string) {
      const variant = await suitcaseRepository.findVariantTitleById(variantId);

      if (!variant || !variant.model) {
        return null;
      }

      const title = `${variant.model.brand} ${variant.model.title} — ${variant.color}, ${variant.size}`;

      return {
        title,
        brand: variant.model.brand,
        modelTitle: variant.model.title,
        color: variant.color,
        size: variant.size,
        sku: variant.sku,
      };
    },

    async getRecommendations(excludeModelId?: string, limit = 4) {
      const safeLimit = Math.min(Math.max(Number(limit) || 4, 1), 12);
      const variants = await suitcaseRepository.findRandomVariantRecommendations(
        excludeModelId,
        safeLimit
      );

      return this.attachVariantRatings(variants);
    },

    async createSuitcase(data: CreateSuitcaseModelDTO, file?: UploadableFile) {
      const uploadedUrl = file
        ? await cloudinaryService.uploadImage(file, 'models')
        : null;
      const baseSlug = generateSlug(data.title);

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
        const maxAttempts = 5;

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          const slug = withSlugSuffix(baseSlug, attempt);
          try {
            return await suitcaseRepository.create({
              ...data,
              slug,
              ...(uploadedUrl ? { mainImage: uploadedUrl } : {}),
              variants: processedVariants,
            });
          } catch (error) {
            if (isSlugUniqueConflict(error) && attempt < maxAttempts - 1) {
              continue;
            }
            throw error;
          }
        }

        throw new ConflictException('Failed to generate a unique slug for suitcase model');
      } catch (error) {
        if (uploadedUrl) {
          await cloudinaryService
            .deleteImage(uploadedUrl)
            .catch((err) => logCleanupError('createSuitcase', err));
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
      const nextTitle = data.title?.trim();
      const prevTitle = existingModel.title.trim();
      const baseSlug =
        nextTitle && nextTitle !== prevTitle
          ? generateSlug(nextTitle)
          : undefined;

      const oldMainUrl = existingModel.mainImage;
      const uploadedUrl = file
        ? await cloudinaryService.uploadImage(file, 'models')
        : null;

      const nextMainUrl = uploadedUrl ?? data.mainImage;
      const cleanupJobs: EnqueueCleanupJobInput[] =
        oldMainUrl && nextMainUrl !== undefined && nextMainUrl !== oldMainUrl
          ? [
              {
                type: CleanupJobType.DELETE_CLOUDINARY_IMAGE,
                payload: { url: oldMainUrl } satisfies Prisma.InputJsonValue,
              },
            ]
          : [];

      try {
        let updated;

        if (!baseSlug) {
          updated = await db.$transaction(async (tx) => {
            const savedModel = await suitcaseRepository.updateModel(
              id,
              {
                ...data,
                ...(nextTitle ? { title: nextTitle } : {}),
                ...(uploadedUrl ? { mainImage: uploadedUrl } : {}),
              },
              tx
            );
            await cleanupJobRepo.enqueueMany(cleanupJobs, tx);
            return savedModel;
          });
        } else {
          const maxAttempts = 5;
          let saved = false;

          for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const slug = withSlugSuffix(baseSlug, attempt);
            try {
              updated = await db.$transaction(async (tx) => {
                const savedModel = await suitcaseRepository.updateModel(
                  id,
                  {
                    ...data,
                    ...(nextTitle ? { title: nextTitle } : {}),
                    slug,
                    ...(uploadedUrl ? { mainImage: uploadedUrl } : {}),
                  },
                  tx
                );
                await cleanupJobRepo.enqueueMany(cleanupJobs, tx);
                return savedModel;
              });
              saved = true;
              break;
            } catch (error) {
              if (isSlugUniqueConflict(error) && attempt < maxAttempts - 1) {
                continue;
              }
              throw error;
            }
          }

          if (!saved) {
            throw new ConflictException('Failed to generate a unique slug for suitcase model');
          }
        }

        return updated;
      } catch (error) {
        if (uploadedUrl) {
          await cloudinaryService
            .deleteImage(uploadedUrl)
            .catch((err) => logCleanupError('updateSuitcaseModel rollback', err));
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
          await cloudinaryService
            .deleteImage(uploadedUrl)
            .catch((err) => logCleanupError('addVariantToModel rollback', err));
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

      const jobs: EnqueueCleanupJobInput[] = Array.from(urlsToDelete).map((url) => ({
        type: CleanupJobType.DELETE_CLOUDINARY_IMAGE,
        payload: { url } satisfies Prisma.InputJsonValue,
      }));

      const deleted = await db.$transaction(async (tx) => {
        const removed = await suitcaseRepository.deleteVariant(variantId, tx);
        await cleanupJobRepo.enqueueMany(jobs, tx);
        return removed;
      });

      return deleted;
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

      const nextMainUrl = uploadedUrl ?? data.mainImage;
      const cleanupJobs: EnqueueCleanupJobInput[] =
        oldMainUrl && nextMainUrl !== undefined && nextMainUrl !== oldMainUrl
          ? [
              {
                type: CleanupJobType.DELETE_CLOUDINARY_IMAGE,
                payload: { url: oldMainUrl } satisfies Prisma.InputJsonValue,
              },
            ]
          : [];

      try {
        const updated = await db.$transaction(async (tx) => {
          const saved = await suitcaseRepository.updateVariant(
            variantId,
            {
              ...data,
              ...(uploadedUrl ? { mainImage: uploadedUrl } : {}),
            },
            tx
          );
          await cleanupJobRepo.enqueueMany(cleanupJobs, tx);
          return saved;
        });

        return updated;
      } catch (error) {
        if (uploadedUrl) {
          await cloudinaryService
            .deleteImage(uploadedUrl)
            .catch((err) => logCleanupError('updateVariantOfModel rollback', err));
        }
        throw error;
      }
    },

    async updateVariantGallery(
      modelId: string,
      variantId: string,
      galleryPlan: GalleryPlanItem[],
      files: UploadableFile[] = []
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

      for (const item of galleryPlan) {
        if (
          item.type === 'file' &&
          (!Number.isInteger(item.index) || item.index < 0 || item.index >= files.length)
        ) {
          throw new BadRequestException(`Missing uploaded file for index ${item.index}`);
        }
      }

      const oldGallery: string[] = Array.isArray(variant.gallery) ? variant.gallery : [];
      const allowedOldUrls = new Set(oldGallery);
      const uploadedUrls: string[] = [];

      try {
        for (const file of files) {
          const url = (await cloudinaryService.uploadImage(file, 'variants/gallery')) as string;
          uploadedUrls.push(url);
        }

        const nextGallery: string[] = [];
        for (const item of galleryPlan) {
          if (item.type === 'url') {
            if (allowedOldUrls.has(item.value)) {
              nextGallery.push(item.value);
            }
          } else if (item.type === 'file') {
            const uploadedUrl = uploadedUrls[item.index];
            if (!uploadedUrl) {
              throw new BadRequestException(`Missing uploaded file for index ${item.index}`);
            }
            nextGallery.push(uploadedUrl);
          }
        }

        const nextSet = new Set(nextGallery);
        const removedUrls = oldGallery.filter((url) => !nextSet.has(url));

        const jobs: EnqueueCleanupJobInput[] = removedUrls.map((url) => ({
          type: CleanupJobType.DELETE_CLOUDINARY_IMAGE,
          payload: { url } satisfies Prisma.InputJsonValue,
        }));

        const updated = await db.$transaction(async (tx) => {
          const saved = await suitcaseRepository.updateVariant(
            variantId,
            { gallery: nextGallery },
            tx
          );
          await cleanupJobRepo.enqueueMany(jobs, tx);
          return saved;
        });

        return updated;
      } catch (error) {
        await Promise.allSettled(
          uploadedUrls.map((url) => cloudinaryService.deleteImage(url))
        );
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

      const jobs: EnqueueCleanupJobInput[] = [
        {
          type: CleanupJobType.DELETE_REVIEWS,
          payload: { suitcaseId: id } satisfies Prisma.InputJsonValue,
        },
        ...Array.from(urlsToDelete).map((url) => ({
          type: CleanupJobType.DELETE_CLOUDINARY_IMAGE,
          payload: { url } satisfies Prisma.InputJsonValue,
        })),
      ];

      const deletedSuitcase = await db.$transaction(async (tx) => {
        const deleted = await suitcaseRepository.delete(id, tx);
        await cleanupJobRepo.enqueueMany(jobs, tx);
        return deleted;
      });

      return deletedSuitcase;
    },
  };
}

export const suitcaseService = createSuitcaseService();