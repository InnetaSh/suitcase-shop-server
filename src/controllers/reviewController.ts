import { Request, Response, NextFunction } from 'express';
import { reviewService as defaultReviewService } from '../services/reviewService.js';

import { UnauthorizedException } from '../errors/UnauthorizedException.js';
import { ErrorMessages } from '../constants/errorMessages.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { getParam } from '../utils/getParam.js';

function getAuthUser(req: Request) {
  if (!req.user) {
    throw new UnauthorizedException(ErrorMessages.UNAUTHORIZED);
  }
  return req.user;
}

export function createReviewController(service = defaultReviewService) {
  return {
    async getBySuitcase(req: Request, res: Response, next: NextFunction) {
      try {
        const suitcaseId = getParam(req, res, 'suitcaseId');
        const result = await service.getSuitcaseReviews(suitcaseId);
        return sendSuccess(res, 200, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async create(req: Request, res: Response, next: NextFunction) {
      try {
        const { userId } = getAuthUser(req);
        const result = await service.createReview(userId, req.body);
        return sendSuccess(res, 201, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async reply(req: Request, res: Response, next: NextFunction) {
      try {
        const { userId } = getAuthUser(req);
        const reviewId = getParam(req, res, 'reviewId');
        const result = await service.createReply(reviewId, userId, req.body);
        return sendSuccess(res, 201, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async update(req: Request, res: Response, next: NextFunction) {
      try {
        const { userId } = getAuthUser(req);
        const reviewId = getParam(req, res, 'reviewId');
        const result = await service.updateReview(reviewId, userId, req.body);
        return sendSuccess(res, 200, { data: result });
      } catch (error) {
        next(error);
      }
    },

    async delete(req: Request, res: Response, next: NextFunction) {
      try {
        const { userId, role } = getAuthUser(req);
        const reviewId = getParam(req, res, 'reviewId');
        const result = await service.deleteReview(reviewId, userId, role);
        return sendSuccess(res, 200, { data: result });
      } catch (error) {
        next(error);
      }
    },
  };
}

export const reviewController = createReviewController();