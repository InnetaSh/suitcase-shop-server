import { z } from 'zod';

const phoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s()-]/g, ''))
  .pipe(
    z
      .string()
      .regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number format (expected E.164 or 7-15 digits)'),
  );

const shippingAddressSchema = z
  .string()
  .trim()
  .min(5, 'Shipping address must be at least 5 characters')
  .max(300, 'Shipping address is too long');

const orderItemSchema = z.object({
  variantId: z.string().uuid('Invalid variant ID'),
  quantity: z.coerce.number().int().positive('Quantity must be greater than 0'),
});

export const createOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1, 'Order must contain at least one item'),
  shippingAddress: shippingAddressSchema,
  phone: phoneSchema,
});

export const updateOrderSchema = z
  .object({
    shippingAddress: shippingAddressSchema.optional(),
    phone: phoneSchema.optional(),
  })
  .refine((data) => data.shippingAddress !== undefined || data.phone !== undefined, {
    message: 'At least one field (shippingAddress or phone) must be provided',
  });

export const orderStatusSchema = z.enum(['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED']);

export const getOrdersQuerySchema = z.object({
  status: orderStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema,
});
