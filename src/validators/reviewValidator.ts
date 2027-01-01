import { z } from 'zod';

export const createReviewSchema = z.object({
  suitcaseId: z.string().trim().min(1, 'suitcaseId is required'),
  rating: z.coerce
    .number({
      error: (issue) =>
        issue.input === undefined || issue.input === null
          ? 'Rating is required'
          : 'Rating must be a number',
    })
    .int('Rating must be an integer')
    .min(1, 'Rating must be at least 1')
    .max(5, 'Rating must be at most 5'),
  comment: z
    .string({
      error: (issue) =>
        issue.input === undefined || issue.input === null
          ? 'Comment is required'
          : 'Comment must be a string',
    })
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(2000, 'Comment must be at most 2000 characters'),
  pros: z.string().trim().max(500, 'Pros must be at most 500 characters').optional(),
  cons: z.string().trim().max(500, 'Cons must be at most 500 characters').optional(),
});

export const createReplySchema = z.object({
  comment: z
    .string({
      error: (issue) =>
        issue.input === undefined || issue.input === null
          ? 'Comment is required'
          : 'Comment must be a string',
    })
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(2000, 'Comment must be at most 2000 characters'),
});

export const updateReviewSchema = z
  .object({
    rating: z.coerce
      .number({ error: 'Rating must be a number' })
      .int('Rating must be an integer')
      .min(1, 'Rating must be at least 1')
      .max(5, 'Rating must be at most 5')
      .optional(),
    comment: z
      .string({ error: 'Comment must be a string' })
      .trim()
      .min(1, 'Comment cannot be empty')
      .max(2000, 'Comment must be at most 2000 characters')
      .optional(),
    pros: z.string().trim().max(500).nullable().optional(),
    cons: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (data) =>
      data.rating !== undefined ||
      data.comment !== undefined ||
      data.pros !== undefined ||
      data.cons !== undefined,
    { message: 'At least one field must be provided for update' },
  );
