import mongoose, { Schema, Document } from 'mongoose';

export type ReviewUserRole = 'ADMIN' | 'CUSTOMER';
export interface IReview extends Document {
  suitcaseId: string;
  parentId: mongoose.Types.ObjectId | null;
  userId: string;
  userName: string;
  userRole: string;
  rating?: number;
  comment: string;
  pros?: string;
  cons?: string;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    suitcaseId: { type: String, required: true, index: true },
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'Review',
      default: null,
      index: true,
    },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true, trim: true },
    userRole: {
      type: String,
      enum: ['ADMIN', 'CUSTOMER'],
      default: 'CUSTOMER',
      required: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: function (this: IReview) {
        return !this.parentId;
      },
    },
    comment: { type: String, required: true, trim: true, maxlength: 2000 },
    pros: { type: String, trim: true, maxlength: 500 },
    cons: { type: String, trim: true, maxlength: 500 },
  },
  {
    timestamps: true,
  },
);

reviewSchema.index({ suitcaseId: 1, parentId: 1, createdAt: -1 });

export const ReviewModel =
  mongoose.models.Review || mongoose.model<IReview>('Review', reviewSchema);
