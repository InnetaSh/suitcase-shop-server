import { Response, NextFunction } from 'express';
import { reviewService } from '../services/reviewService.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { UnauthorizedException } from '../errors/UnauthorizedException.js';
import { ErrorMessages } from '../constants/errorMessages.js';

function getAuthUser(req: AuthenticatedRequest) {
  if (!req.user) {
    throw new UnauthorizedException(ErrorMessages.UNAUTHORIZED);
  }
  return req.user;
}

export const reviewController = {
  async getBySuitcase(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { suitcaseId } = req.params;
      const data = await reviewService.getSuitcaseReviews(suitcaseId as string);
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  },

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = getAuthUser(req);
      const review = await reviewService.createReview(userId, req.body);
      res.status(201).json({ status: 'success', data: review });
    } catch (error) {
      next(error);
    }
  },

  async reply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = getAuthUser(req);
      const { reviewId } = req.params;
      const reply = await reviewService.createReply(reviewId as string, userId, req.body);
      res.status(201).json({ status: 'success', data: reply });
    } catch (error) {
      next(error);
    }
  },

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = getAuthUser(req);
      const { reviewId } = req.params;
      const updated = await reviewService.updateReview(reviewId as string, userId, req.body);
      res.status(200).json({ status: 'success', data: updated });
    } catch (error) {
      next(error);
    }
  },

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { userId, role } = getAuthUser(req);
      const { reviewId } = req.params;
      const result = await reviewService.deleteReview(reviewId as string, userId, role);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  },
};