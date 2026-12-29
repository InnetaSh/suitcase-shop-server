import { z } from 'zod';

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid id format'),
});

export const variantParamsSchema = z.object({
  id: z.string().uuid('Invalid suitcase id format'),
  variantId: z.string().uuid('Invalid variant id format'),
});

export const suitcaseSortSchema = z.enum([
  'default',
  'price-low',
  'price-high',
  'popularity',
  'rating',
  'title-asc',
  'title-desc',
  'brand-asc',
]);

const booleanQuerySchema = z.preprocess((val) => {
  if (val === undefined || val === '') return undefined;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return val;
}, z.boolean().optional());

export const suitcaseQuerySchema = z
  .object({
    search: z.string().trim().min(1).optional(),
    brand: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    color: z.string().trim().min(1).optional(),
    size: z.string().trim().min(1).optional(),
    salesStatus: booleanQuerySchema,
    onSale: booleanQuerySchema,
    minPrice: z.coerce.number().nonnegative().optional(),
    maxPrice: z.coerce.number().nonnegative().optional(),
    sort: suitcaseSortSchema.optional().default('default'),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: 'minPrice must be less than or equal to maxPrice',
      path: ['minPrice'],
    }
  )
  .transform((data) => ({
    ...data,
    salesStatus: data.salesStatus ?? data.onSale,
  }));

export const suitcaseIdParamSchema = z.object({
  suitcaseId: z.string().uuid('Invalid suitcase id format'),
});

export const reviewIdParamSchema = z.object({
  reviewId: z.string().uuid('Invalid review id format'),
});