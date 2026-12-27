import { Request, Response,NextFunction } from 'express';
import { suitcaseService as defaultSuitcaseService } from '../services/suitcaseService.js';

import { UploadableFile } from '../services/cloudinaryService.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import {
  AddSuitcaseVariantDTO,
  CreateSuitcaseModelDTO,
  SuitcaseQueryDTO,
  UpdateSuitcaseVariantDTO,
} from '../types/suitcase.types.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { getParam } from '../utils/getParam.js';
import { getValidatedQuery } from '../utils/getValidatedQuery.js';

import type { GalleryPlanItem } from '../types/suitcase.types.js';


export function createSuitcaseController(suitcaseService = defaultSuitcaseService) {
  return {
    async getSuitcases(req: Request, res: Response) {
     const query = getValidatedQuery<SuitcaseQueryDTO>(req, res);
      const result = await suitcaseService.getFilteredSuitcases(query);
      return sendSuccess(res, 200, { data: result });
    },

    async getSuitcaseById(req: Request, res: Response) {
      const id = getParam(req, res, 'id');
      const result = await suitcaseService.getSuitcaseById(id);
      return sendSuccess(res, 200, { data: result });
    },

    async getRecommendations(req: Request, res: Response, next: NextFunction) {
      try {
        const excludeModelId =
          typeof req.query.excludeModelId === 'string' && req.query.excludeModelId.trim()
            ? req.query.excludeModelId.trim()
            : undefined;

        const limit = req.query.limit ? Number(req.query.limit) : 4;
        const result = await suitcaseService.getRecommendations(excludeModelId, limit);

        return sendSuccess(res, 200, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async createSuitcase(req: Request, res: Response) {
      const payload = req.body as CreateSuitcaseModelDTO;
      const result = await suitcaseService.createSuitcase(payload, req.file);
      return sendSuccess(res, 201, { data: result });
    },

    async updateSuitcaseModel(req: Request, res: Response) {
      const id = getParam(req, res, 'id');
      const result = await suitcaseService.updateSuitcaseModel(
        id,
        req.body,
        req.file
      );
      return sendSuccess(res, 200, { data: result });
    },

    async addVariant(req: Request, res: Response) {
      const id = getParam(req, res, 'id');
      const payload = req.body as AddSuitcaseVariantDTO;
      const result = await suitcaseService.addVariantToModel(
        id,
        payload,
        req.file
      );
      return sendSuccess(res, 201, { data: result });
    },

    async updateVariant(req: Request, res: Response) {
      const id = getParam(req, res, 'id');
      const variantId = getParam(req, res, 'variantId');
      const payload = req.body as UpdateSuitcaseVariantDTO;
      const result = await suitcaseService.updateVariantOfModel(
        id,
        variantId,
        payload,
        req.file
      );
      return sendSuccess(res, 200, { data: result });
    },

    async updateVariantGallery(req: Request, res: Response) {
      const id = getParam(req, res, 'id');
      const variantId = getParam(req, res, 'variantId');
      const files = (req.files as UploadableFile[] | undefined) ?? [];
      const galleryPlan = req.body.galleryPlan as GalleryPlanItem[];

      const result = await suitcaseService.updateVariantGallery(
        id,
        variantId,
        galleryPlan,
        files
      );

      return sendSuccess(res, 200, { data: result });
    },

    async deleteVariant(req: Request, res: Response) {
      const id = getParam(req, res, 'id');
      const variantId = getParam(req, res, 'variantId');
      await suitcaseService.removeVariantFromModel(id, variantId);
      return sendSuccess(res, 200, { message: 'Variant successfully deleted' })
    },

    async deleteSuitcase(req: Request, res: Response) {
      const id = getParam(req, res, 'id');
      const result = await suitcaseService.deleteSuitcase(id);
      return sendSuccess(res, 200, { data: result });
    },
  };
}

export const suitcaseController = createSuitcaseController();