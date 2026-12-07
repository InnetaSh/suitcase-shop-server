import { reviewRepository } from '../repositories/reviewRepository.js';
import { suitcaseRepository } from '../repositories/suitcaseRepository.js';
import { prisma } from '../lib/prisma.js';
import { CreateReviewDTO, UpdateReviewDTO } from '../types/review.types.js';
import { NotFoundException } from '../errors/NotFoundException.js';
import { ConflictException } from '../errors/ConflictException.js';
import { ForbiddenException } from '../errors/ForbiddenException.js';

export const reviewService = {
  async createReview(userId: string, dto: CreateReviewDTO) {
    const suitcase = await suitcaseRepository.findById(dto.suitcaseId);
    if (!suitcase) {
      throw new NotFoundException('Suitcase model not found');
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const existingReview = await reviewRepository.findByUserAndSuitcase(userId, dto.suitcaseId);
    if (existingReview) {
      throw new ConflictException('You have already reviewed this suitcase');
    }

    return await reviewRepository.create({
      ...dto,
      userId,
      userName: user.fullName || user.email.split('@')[0],
    });
  },

  async getSuitcaseReviews(suitcaseId: string) {
    const [reviews, stats] = await Promise.all([
      reviewRepository.findBySuitcaseId(suitcaseId),
      reviewRepository.getRatingStats(suitcaseId),
    ]);

    return {
      stats,
      reviews,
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

    return await reviewRepository.update(reviewId, dto);
  },

  async deleteReview(reviewId: string, userId: string, userRole: string) {
    const review = await reviewRepository.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.userId !== userId && userRole !== 'ADMIN') {
      throw new ForbiddenException('You do not have permission to delete this review');
    }

    await reviewRepository.delete(reviewId);
    return { message: 'Review deleted successfully' };
  },
};