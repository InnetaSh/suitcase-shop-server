import { Request, Response } from 'express';
import { suitcaseService } from '../services/suitcaseService.js';
import {
  AddSuitcaseVariantDTO,
  CreateSuitcaseModelDTO,
  UpdateSuitcaseVariantDTO,
} from '../types/suitcase.types.js';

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

  return {
    ...(body as unknown as T),
    ...(blocks !== undefined ? { blocks } : {}),
    ...(gallery !== undefined ? { gallery } : {}),
  };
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