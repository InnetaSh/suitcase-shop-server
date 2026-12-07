import { z } from 'zod';

function parseJsonIfString(val: unknown) {
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return val;
  }
}

function parseBooleanIfString(val: unknown) {
  if (val === 'true') return true;
  if (val === 'false') return false;
  return val;
}

export const suitcaseVariantSchema = z.object({
  sku: z.string().min(1).optional(),
  color: z.string().min(2, 'Color is required'),
  size: z.string().min(1, 'Size is required'),
  price: z.coerce.number().positive('Price must be a positive number'),
  rating: z.coerce.number().min(0).max(5).optional(),
  salesStatus: z.preprocess(parseBooleanIfString, z.boolean()).optional(),
  popularity: z.coerce.number().int().optional(),
  blocks: z.preprocess(parseJsonIfString, z.array(z.string())).optional(),
  mainImage: z.string().nullable().optional(),
  gallery: z.preprocess(parseJsonIfString, z.array(z.string())).optional(),
  inStock: z.coerce.number().int().nonnegative().optional(),
  reserved: z.coerce.number().int().nonnegative().optional(),
});

export const createSuitcaseSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters long'),
  brand: z.string().min(2, 'Brand is required'),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  mainImage: z.string().nullable().optional(),
  variants: z.preprocess(
    parseJsonIfString,
    z.array(suitcaseVariantSchema).min(1, 'At least one variant is required')
  ),
});

export const updateSuitcaseModelSchema = z.object({
  title: z.string().min(2).optional(),
  brand: z.string().min(2).optional(),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  mainImage: z.string().nullable().optional(),
});

export const addVariantSchema = suitcaseVariantSchema;

export const updateVariantSchema = suitcaseVariantSchema.partial();