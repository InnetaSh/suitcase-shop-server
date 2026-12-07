import { Request, Response } from 'express';
import { stockService } from '../services/stockService.js';

export const stockController = {
  async getStockByVariant(req: Request, res: Response) {
    const { variantId } = req.params;
    const stockInfo = await stockService.getVariantStock(variantId as string);
    res.status(200).json({ status: 'success', data: stockInfo });
  },

  async addStock(req: Request, res: Response) {
    const { variantId } = req.params;
    const { quantity } = req.body;
    
    const updatedStock = await stockService.addStock(variantId as string, Number(quantity));
    res.status(200).json({ status: 'success', data: updatedStock });
  },

  async removeStock(req: Request, res: Response) {
    const { variantId } = req.params;
    const { quantity } = req.body;

    const updatedStock = await stockService.removeStock(variantId as string, Number(quantity));
    res.status(200).json({ status: 'success', data: updatedStock });
  },
};