import mongoose, { Schema, Document } from 'mongoose';

export interface IReview extends Document {
  suitcaseId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  pros?: string;
  cons?: string;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    suitcaseId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 2000 },
    pros: { type: String, trim: true, maxlength: 500 },
    cons: { type: String, trim: true, maxlength: 500 },
  },
  {
    timestamps: true,
  }
);

reviewSchema.index({ suitcaseId: 1, userId: 1 }, { unique: true });

export const ReviewModel = mongoose.model<IReview>('Review', reviewSchema);