import { Request, Response } from 'express';
import { reviewService } from '../services/reviewService.js';

export const reviewController = {
  async getBySuitcase(req: Request, res: Response) {
    const { suitcaseId } = req.params;
    const data = await reviewService.getSuitcaseReviews(suitcaseId as string);
    res.status(200).json({ status: 'success', data });
  },

  async create(req: Request, res: Response) {
    const userId = req.params.userId as string;
    const review = await reviewService.createReview(userId, req.body);
    res.status(201).json({ status: 'success', data: review });
  },

  async update(req: Request, res: Response) {
     const userId = req.params.userId as string;
    const { reviewId } = req.params;
    const updated = await reviewService.updateReview(reviewId as string, userId, req.body);
    res.status(200).json({ status: 'success', data: updated });
  },

  async delete(req: Request, res: Response) {
    const userId = req.params.userId as string;
    const { reviewId, role } = req.body;
    const result = await reviewService.deleteReview(reviewId as string, userId, role);
    res.status(200).json({ status: 'success', data: result });
  },
};