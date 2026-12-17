import { Request, Response } from 'express';
import { suitcaseService } from '../services/suitcaseService.js';
import { UploadableFile } from '../services/cloudinaryService.js';
import { BadRequestException } from '../errors/BadRequestException.js';
import {
  AddSuitcaseVariantDTO,
  CreateSuitcaseModelDTO,
  UpdateSuitcaseVariantDTO,
} from '../types/suitcase.types.js';

type GalleryPlanItem =
  | { type: 'url'; value: string }
  | { type: 'file'; index: number };

function parseNumberField(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isNaN(num) ? undefined : num;
}

function parseBooleanField(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

function parseCreateBody(body: Record<string, unknown>) {
  const variants =
    typeof body.variants === 'string'
      ? JSON.parse(body.variants)
      : body.variants;

  return {
    ...(body as unknown as CreateSuitcaseModelDTO),
    variants,
  };
}

function parseVariantBody<T extends AddSuitcaseVariantDTO | UpdateSuitcaseVariantDTO>(
  body: Record<string, unknown>
): T {
  const blocks =
    typeof body.blocks === 'string' ? JSON.parse(body.blocks) : body.blocks;
  const gallery =
    typeof body.gallery === 'string' ? JSON.parse(body.gallery) : body.gallery;

  const price = parseNumberField(body.price);
  const rating = parseNumberField(body.rating);
  const popularity = parseNumberField(body.popularity);
  const inStock = parseNumberField(body.inStock);
  const reserved = parseNumberField(body.reserved);
  const salesStatus = parseBooleanField(body.salesStatus);

  return {
    ...(body as unknown as T),
    ...(blocks !== undefined ? { blocks } : {}),
    ...(gallery !== undefined ? { gallery } : {}),
    ...(price !== undefined ? { price } : {}),
    ...(rating !== undefined ? { rating } : {}),
    ...(popularity !== undefined ? { popularity } : {}),
    ...(inStock !== undefined ? { inStock } : {}),
    ...(reserved !== undefined ? { reserved } : {}),
    ...(salesStatus !== undefined ? { salesStatus } : {}),
  };
}

function parseGalleryPlan(rawPlan: unknown): GalleryPlanItem[] {
  const parsed = typeof rawPlan === 'string' ? JSON.parse(rawPlan) : rawPlan;

  if (!Array.isArray(parsed)) {
    throw new BadRequestException('galleryPlan must be an array');
  }

  for (const item of parsed) {
    if (!item || typeof item !== 'object') {
      throw new BadRequestException('Invalid galleryPlan item');
    }

    if (item.type === 'url') {
      if (typeof item.value !== 'string' || !item.value.trim()) {
        throw new BadRequestException('Invalid url item in galleryPlan');
      }
    } else if (item.type === 'file') {
      if (typeof item.index !== 'number' || !Number.isInteger(item.index) || item.index < 0) {
        throw new BadRequestException('Invalid file index in galleryPlan');
      }
    } else {
      throw new BadRequestException('Unsupported galleryPlan item type');
    }
  }

  return parsed as GalleryPlanItem[];
}

export const suitcaseController = {
  async getSuitcases(req: Request, res: Response) {
    const suitcases = await suitcaseService.getAllSuitcases();
    res.status(200).json({ status: 'success', data: suitcases });
  },

  async getSuitcaseById(req: Request, res: Response) {
    const { id } = req.params;
    const suitcase = await suitcaseService.getSuitcaseById(id as string);
    res.status(200).json({ status: 'success', data: suitcase });
  },

  async createSuitcase(req: Request, res: Response) {
    const payload = parseCreateBody(req.body);
    const newSuitcase = await suitcaseService.createSuitcase(payload, req.file);
    res.status(201).json({ status: 'success', data: newSuitcase });
  },

  async updateSuitcaseModel(req: Request, res: Response) {
    const { id } = req.params;
    const updatedModel = await suitcaseService.updateSuitcaseModel(
      id as string,
      req.body,
      req.file
    );
    res.status(200).json({ status: 'success', data: updatedModel });
  },

  async addVariant(req: Request, res: Response) {
    const { id } = req.params;
    const payload = parseVariantBody<AddSuitcaseVariantDTO>(req.body);
    const newVariant = await suitcaseService.addVariantToModel(
      id as string,
      payload,
      req.file
    );
    res.status(201).json({ status: 'success', data: newVariant });
  },

  async updateVariant(req: Request, res: Response) {
    const { id, variantId } = req.params;
    const payload = parseVariantBody<UpdateSuitcaseVariantDTO>(req.body);
    const updatedVariant = await suitcaseService.updateVariantOfModel(
      id as string,
      variantId as string,
      payload,
      req.file
    );
    res.status(200).json({ status: 'success', data: updatedVariant });
  },

  async updateVariantGallery(req: Request, res: Response) {
    const { id, variantId } = req.params;
    const files = (req.files as UploadableFile[] | undefined) ?? [];
    const galleryPlan = parseGalleryPlan(req.body?.galleryPlan);

    const updatedVariant = await suitcaseService.updateVariantGallery(
      id as string,
      variantId as string,
      galleryPlan,
      files
    );

    res.status(200).json({ status: 'success', data: updatedVariant });
  },

  async deleteVariant(req: Request, res: Response) {
    const { id, variantId } = req.params;
    await suitcaseService.removeVariantFromModel(id as string, variantId as string);
    res.status(200).json({ status: 'success', message: 'Variant successfully deleted' });
  },

  async deleteSuitcase(req: Request, res: Response) {
    const { id } = req.params;
    const deletedSuitcase = await suitcaseService.deleteSuitcase(id as string);
    res.status(200).json({ status: 'success', data: deletedSuitcase });
  },
};