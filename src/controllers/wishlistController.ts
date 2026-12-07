import { Request, Response } from 'express';
import { wishlistService } from '../services/wishlistService.js';

export const wishlistController = {
  async getFavorites(req: Request, res: Response) {
    const userId = req.params.userId as string;
    const favorites = await wishlistService.getFavorites(userId);
    res.status(200).json({ status: 'success', data: favorites });
  },

  async addToFavorites(req: Request, res: Response) {
    const userId = req.params.userId as string;
    const { suitcaseId } = req.body;
    const suitcase = await wishlistService.addToFavorites(userId, suitcaseId);
    res.status(201).json({ status: 'success', data: suitcase });
  },

  async removeFromFavorites(req: Request, res: Response) {
    const userId = req.params.userId as string;
    const { suitcaseId } = req.body;
    const result = await wishlistService.removeFromFavorites(userId, suitcaseId);
    res.status(200).json({ status: 'success', data: result });
  },
};