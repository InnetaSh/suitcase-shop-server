import mongoose from 'mongoose';
import { ReviewModel as DefaultReviewModel, type IReview } from '../models/Review.js';
import { CreateReviewDTO, CreateReplyDTO, UpdateReviewDTO } from '../types/review.types.js';

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export function createReviewRepository(ReviewModel: typeof DefaultReviewModel = DefaultReviewModel) {
  return {
    async createReview(
      data: CreateReviewDTO & { userId: string; userName: string; userRole: string }
    ) {
      const created = await ReviewModel.create({
        ...data,
        parentId: null,
      });
      return created.toObject();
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

      type DeleteWithRepliesNode = Omit<IReview, keyof mongoose.Document> & {
        _id: mongoose.Types.ObjectId;
        idsToDelete: mongoose.Types.ObjectId[];
      };

      const [node] = await ReviewModel.aggregate<DeleteWithRepliesNode>([
        { $match: { _id: rootObjectId } },
        {
          $graphLookup: {
            from: ReviewModel.collection.name,
            startWith: '$_id',
            connectFromField: '_id',
            connectToField: 'parentId',
            as: 'descendants',
            maxDepth: 20,
          },
        },
        {
          $set: {
            idsToDelete: {
              $concatArrays: [['$_id'], '$descendants._id'],
            },
          },
        },
        { $unset: 'descendants' },
      ]);

      if (!node) {
        return null;
      }

      const { idsToDelete, ...target } = node;
      await ReviewModel.deleteMany({ _id: { $in: idsToDelete } });

      return target;
    },

    async deleteAllBySuitcaseId(suitcaseId: string) {
      return await ReviewModel.deleteMany({ suitcaseId });
    },

    async getRatingStats(suitcaseId: string) {
      const [stats] = await ReviewModel.aggregate<{
        averageRating: number | null;
        totalReviews: number;
      }>([
        {
          $match: {
            suitcaseId,
            parentId: null,
            rating: { $type: 'number' },
          },
        },
        {
          $group: {
            _id: '$suitcaseId',
            averageRating: { $avg: '$rating' },
            totalReviews: { $sum: 1 },
          },
        },
      ]);

      return {
        averageRating:
          stats?.averageRating != null
            ? Math.round(stats.averageRating * 10) / 10
            : 0,
        totalReviews: stats?.totalReviews ?? 0,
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
    },
  };
}

export const reviewRepository = createReviewRepository();