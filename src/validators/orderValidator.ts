import { z } from 'zod';

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
      })
    )
    .min(1),
  shippingAddress: z.string().trim().min(5).optional(),
});

export const updateOrderSchema = z.object({
  shippingAddress: z.string().trim().min(5).optional(),
});