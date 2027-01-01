import { z } from 'zod';

function parseJsonIfString(val: unknown) {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return val;
  }
}

function parseBooleanIfString(val: unknown) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
    if (normalized === '') return undefined;
  }
  return val;
}

const optionalCoercedNumber = (schema: z.ZodType<number, unknown>) =>
  z.preprocess((val) => {
    if (val === '' || val === null || val === undefined) return undefined;
    return val;
  }, schema.optional());

const optionalJsonStringArray = z.preprocess((val) => {
  const parsed = parseJsonIfString(val);
  if (parsed === undefined || parsed === null) return undefined;
  return parsed;
}, z.array(z.string()).optional());

const galleryPlanItemSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('url'),
    value: z.string().trim().min(1, 'Invalid url item in galleryPlan'),
  }),
  z.object({
    type: z.literal('file'),
    index: z.coerce.number().int().nonnegative('Invalid file index in galleryPlan'),
  }),
]);

export const stockItemSchema = z.object({
  warehouseId: z.string().uuid().optional(),
  quantity: z.coerce.number().int().nonnegative(),
  reserved: z.coerce.number().int().nonnegative().optional(),
});

export const stocksFieldSchema = z.preprocess((val) => {
  const parsed = parseJsonIfString(val);
  if (parsed === undefined || parsed === null) return undefined;
  return parsed;
}, z.array(stockItemSchema).optional());

export const updateVariantGallerySchema = z.object({
  galleryPlan: z.preprocess(
    parseJsonIfString,
    z.array(galleryPlanItemSchema).min(1, 'galleryPlan must be a non-empty array'),
  ),
});

export const suitcaseVariantSchema = z.object({
  sku: z.string().trim().min(1).optional(),
  color: z.string().trim().min(2, 'Color is required'),
  size: z.string().trim().min(1, 'Size is required'),
  price: z.coerce.number().positive('Price must be a positive number'),
  rating: optionalCoercedNumber(z.coerce.number().min(0).max(5)),
  salesStatus: z.preprocess(parseBooleanIfString, z.boolean().optional()),
  popularity: optionalCoercedNumber(z.coerce.number().int().nonnegative()),
  blocks: optionalJsonStringArray,
  mainImage: z.string().nullable().optional(),
  gallery: optionalJsonStringArray,
  inStock: optionalCoercedNumber(z.coerce.number().int().nonnegative()),
  reserved: optionalCoercedNumber(z.coerce.number().int().nonnegative()),
});

export const createSuitcaseSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters long'),
  brand: z.string().trim().min(2, 'Brand is required'),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  mainImage: z.string().nullable().optional(),
  variants: z.preprocess(
    parseJsonIfString,
    z.array(suitcaseVariantSchema).min(1, 'At least one variant is required'),
  ),
});

export const updateSuitcaseModelSchema = z.object({
  title: z.string().trim().min(2).optional(),
  brand: z.string().trim().min(2).optional(),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  mainImage: z.string().nullable().optional(),
});

export const addVariantSchema = suitcaseVariantSchema;

export const updateVariantSchema = suitcaseVariantSchema.partial();
