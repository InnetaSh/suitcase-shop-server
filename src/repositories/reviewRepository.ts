import { ReviewModel } from '../models/Review.js';
import { CreateReviewDTO, UpdateReviewDTO } from '../types/review.types.js';

export const reviewRepository = {
  async create(data: CreateReviewDTO & { userId: string; userName: string }) {
    return await ReviewModel.create(data);
  },

  async findBySuitcaseId(suitcaseId: string) {
    return await ReviewModel.find({ suitcaseId }).sort({ createdAt: -1 }).lean();
  },

  async findByUserAndSuitcase(userId: string, suitcaseId: string) {
    return await ReviewModel.findOne({ userId, suitcaseId }).lean();
  },

  async findById(id: string) {
    return await ReviewModel.findById(id);
  },

  async update(id: string, data: UpdateReviewDTO) {
    return await ReviewModel.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    }).lean();
  },

  async delete(id: string) {
    return await ReviewModel.findByIdAndDelete(id);
  },

  async getRatingStats(suitcaseId: string) {
    const stats = await ReviewModel.aggregate([
      { $match: { suitcaseId } },
      {
        $group: {
          _id: '$suitcaseId',
          averageRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 },
        },
      },
    ]);

    if (stats.length === 0) {
      return { averageRating: 0, totalReviews: 0 };
    }

    return {
      averageRating: Number(stats[0].averageRating.toFixed(1)),
      totalReviews: stats[0].totalReviews,
    };
  },
};