import mongoose from 'mongoose';
import { ReviewModel } from '../models/Review.js';
import { CreateReviewDTO, CreateReplyDTO, UpdateReviewDTO } from '../types/review.types.js';
import { ConflictException } from '../errors/ConflictException.js';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export const reviewRepository = {
  async createReview(
    data: CreateReviewDTO & { userId: string; userName: string; userRole: string }
  ) {
    try {
      const created = await ReviewModel.create({
        ...data,
        parentId: null,
      });
      return created.toObject();
    } catch (error: unknown) {
      throw error;
    }
  },

  async createReply(
    data: CreateReplyDTO & {
      suitcaseId: string;
      parentId: string;
      userId: string;
      userName: string;
      userRole: string;
    }
  ) {
    const created = await ReviewModel.create({
      suitcaseId: data.suitcaseId,
      parentId: new mongoose.Types.ObjectId(data.parentId),
      userId: data.userId,
      userName: data.userName,
      userRole: data.userRole,
      comment: data.comment,
    });
    return created.toObject();
  },

  async findAllBySuitcaseId(suitcaseId: string) {
    return await ReviewModel.find({ suitcaseId }).sort({ createdAt: 1 }).lean();
  },

  async findRootByUserAndSuitcase(userId: string, suitcaseId: string) {
    return await ReviewModel.findOne({
      userId,
      suitcaseId,
      parentId: null,
    }).lean();
  },

  async findById(id: string) {
    if (!isValidObjectId(id)) {
      return null;
    }
    return await ReviewModel.findById(id).lean();
  },

  async update(id: string, data: UpdateReviewDTO) {
    if (!isValidObjectId(id)) {
      return null;
    }

    const updatePayload: Record<string, unknown> = {};
    const unsetPayload: Record<string, 1> = {};

    if (data.rating !== undefined) updatePayload.rating = data.rating;
    if (data.comment !== undefined) updatePayload.comment = data.comment;

    if (data.pros === null) {
      unsetPayload.pros = 1;
    } else if (data.pros !== undefined) {
      updatePayload.pros = data.pros;
    }

    if (data.cons === null) {
      unsetPayload.cons = 1;
    } else if (data.cons !== undefined) {
      updatePayload.cons = data.cons;
    }

    return await ReviewModel.findByIdAndUpdate(
      id,
      {
        ...(Object.keys(updatePayload).length > 0 ? { $set: updatePayload } : {}),
        ...(Object.keys(unsetPayload).length > 0 ? { $unset: unsetPayload } : {}),
      },
      { new: true, runValidators: true }
    ).lean();
  },

  async deleteWithReplies(id: string) {
    if (!isValidObjectId(id)) {
      return null;
    }

    const rootObjectId = new mongoose.Types.ObjectId(id);
    const target = await ReviewModel.findById(rootObjectId).lean();
    if (!target) {
      return null;
    }

    const idsToDelete: mongoose.Types.ObjectId[] = [rootObjectId];
    let currentParentIds: mongoose.Types.ObjectId[] = [rootObjectId];

    while (currentParentIds.length > 0) {
      const children = await ReviewModel.find(
        { parentId: { $in: currentParentIds } },
        { _id: 1 }
      ).lean();

      if (children.length === 0) {
        break;
      }

      const childIds = children.map((child) => child._id as mongoose.Types.ObjectId);
      idsToDelete.push(...childIds);
      currentParentIds = childIds;
    }

    await ReviewModel.deleteMany({ _id: { $in: idsToDelete } });
    return target;
  },

  async deleteAllBySuitcaseId(suitcaseId: string) {
    return await ReviewModel.deleteMany({ suitcaseId });
  },

  async getRatingStats(suitcaseId: string) {
    const stats = await ReviewModel.aggregate([
      { $match: { suitcaseId, parentId: null } },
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

  async getRatingStatsBySuitcaseIds(suitcaseIds: string[]) {
    if (!suitcaseIds.length) {
      return new Map<string, { rating: number; reviewsCount: number }>();
    }

    const rows = await ReviewModel.aggregate([
      {
        $match: {
          suitcaseId: { $in: suitcaseIds },
          parentId: null,
          rating: { $type: 'number' },
        },
      },
      {
        $group: {
          _id: '$suitcaseId',
          avgRating: { $avg: '$rating' },
          reviewsCount: { $sum: 1 },
        },
      },
    ]);

    return new Map(
      rows.map((row) => [
        String(row._id),
        {
          rating: Math.round(Number(row.avgRating) * 10) / 10,
          reviewsCount: Number(row.reviewsCount),
        },
      ])
    );
  }
};