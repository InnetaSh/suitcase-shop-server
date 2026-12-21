import { z } from 'zod';

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid id format'),
});

export const variantParamsSchema = z.object({
  id: z.string().uuid('Invalid suitcase id format'),
  variantId: z.string().uuid('Invalid variant id format'),
});

export const suitcaseQuerySchema = z.object({
  search: z.string().trim().min(1).optional(),
  brand: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});