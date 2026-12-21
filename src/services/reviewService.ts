import { reviewRepository as defaultReviewRepository } from '../repositories/reviewRepository.js';
import { suitcaseRepository as defaultSuitcaseRepository } from '../repositories/suitcaseRepository.js';
import { authRepository as defaultAuthRepository } from '../repositories/authRepository.js';

import { CreateReviewDTO, CreateReplyDTO, UpdateReviewDTO } from '../types/review.types.js';
import { NotFoundException } from '../errors/NotFoundException.js';
import { ForbiddenException } from '../errors/ForbiddenException.js';
import { BadRequestException } from '../errors/BadRequestException.js';

type ReviewNode = {
  _id: { toString(): string } | string;
  suitcaseId: string;
  parentId?: { toString(): string } | string | null;
  userId: string;
  userName: string;
  userRole: string;
  rating?: number;
  comment: string;
  pros?: string;
  cons?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  replies: ReviewNode[];
};

export interface ReviewServiceDeps {
  reviewRepository: typeof defaultReviewRepository;
  suitcaseRepository: typeof defaultSuitcaseRepository;
  authRepository: typeof defaultAuthRepository;
}

const defaultDeps: ReviewServiceDeps = {
  reviewRepository: defaultReviewRepository,
  suitcaseRepository: defaultSuitcaseRepository,
  authRepository: defaultAuthRepository
};

export function createReviewService(deps: ReviewServiceDeps = defaultDeps) {
  const { 
    reviewRepository,
    suitcaseRepository,
    authRepository
  } = deps;

  return {
      async createReview(userId: string, dto: CreateReviewDTO) {
        const suitcase = await suitcaseRepository.findById(dto.suitcaseId);
        if (!suitcase) {
          throw new NotFoundException('Suitcase model not found');
        }

        const user = await authRepository.findById(userId);
        if (!user) {
          throw new NotFoundException('User not found');
        }

        return await reviewRepository.createReview({
          ...dto,
          userId,
          userName: user.fullName || user.email?.split('@')[0] || 'User',
          userRole: user.role,
        });
      },

      async createReply(parentReviewId: string, userId: string, dto: CreateReplyDTO) {
        const parentReview = await reviewRepository.findById(parentReviewId);
        if (!parentReview) {
          throw new NotFoundException('Review not found');
        }

        const user = await authRepository.findById(userId);
        if (!user) {
          throw new NotFoundException('User not found');
        }

        return await reviewRepository.createReply({
          suitcaseId: parentReview.suitcaseId,
          parentId: parentReviewId,
          userId,
          userName: user.fullName || user.email?.split('@')[0] || 'User',
          userRole: user.role,
          comment: dto.comment,
        });
      },

      async getSuitcaseReviews(suitcaseId: string) {
        const suitcase = await suitcaseRepository.findById(suitcaseId);
        if (!suitcase) {
          throw new NotFoundException('Suitcase model not found');
        }

        const [allItems, stats] = await Promise.all([
          reviewRepository.findAllBySuitcaseId(suitcaseId),
          reviewRepository.getRatingStats(suitcaseId),
        ]);

        const nodesById = new Map<string, ReviewNode>();
        const rootReviews: ReviewNode[] = [];

        for (const item of allItems) {
          const node: ReviewNode = {
            ...(item as Omit<ReviewNode, 'replies'>),
            replies: [],
          };
          nodesById.set(node._id.toString(), node);
        }

        for (const node of nodesById.values()) {
          if (!node.parentId) {
            rootReviews.push(node);
          } else {
            const parentNode = nodesById.get(node.parentId.toString());
            if (parentNode) {
              parentNode.replies.push(node);
            }
          }
        }

        return {
          stats,
          reviews: rootReviews.reverse(),
        };
      },

      async updateReview(reviewId: string, userId: string, dto: UpdateReviewDTO) {
        const review = await reviewRepository.findById(reviewId);
        if (!review) {
          throw new NotFoundException('Review not found');
        }

        if (review.userId !== userId) {
          throw new ForbiddenException('You can only edit your own reviews');
        }

        const sanitizedDto: UpdateReviewDTO = review.parentId
          ? { comment: dto.comment }
          : {
            ...(dto.rating !== undefined && { rating: dto.rating }),
            ...(dto.comment !== undefined && { comment: dto.comment }),
            ...(dto.pros !== undefined && { pros: dto.pros }),
            ...(dto.cons !== undefined && { cons: dto.cons }),
          };

        if (review.parentId && sanitizedDto.comment === undefined) {
          throw new BadRequestException('Only comment can be updated for a reply');
        }

        return await reviewRepository.update(reviewId, sanitizedDto);
      },

      async deleteReview(reviewId: string, userId: string, userRole: string) {
        const review = await reviewRepository.findById(reviewId);
        if (!review) {
          throw new NotFoundException('Review not found');
        }

        if (review.userId !== userId && userRole !== 'ADMIN') {
          throw new ForbiddenException('You do not have permission to delete this review');
        }

        await reviewRepository.deleteWithReplies(reviewId);
        return { message: 'Review deleted successfully' };
      },
    };
  }
  export const reviewService = createReviewService();