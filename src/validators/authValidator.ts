import { z } from 'zod';
import { ErrorMessages } from '../constants/errorMessages.js';

export const registerSchema = z.object({
    email: z.email(ErrorMessages.INVALID_EMAIL),
    password: z.string().min(6, ErrorMessages.PASSWORD_MIN_LENGTH),
    fullName: z.string().min(2, ErrorMessages.FULL_NAME_SHORT).optional(),
});

export const loginSchema = z.object({
    email: z.email(ErrorMessages.INVALID_EMAIL),
    password: z.string().min(1, ErrorMessages.PASSWORD_REQUIRED),
});

export const updateProfileSchema = z.object({
    email: z.email(ErrorMessages.INVALID_EMAIL).optional(),
    fullName: z.string().trim().min(2, ErrorMessages.FULL_NAME_SHORT).nullable().optional(),
    shippingAddress: z
        .string()
        .trim()
        .min(2, 'Shipping address is too short')
        .max(300, 'Shipping address is too long')
        .nullable()
        .optional(),
    phone: z
        .string()
        .trim()
        .min(5, 'Phone number is too short')
        .max(30, 'Phone number is too long')
        .nullable()
        .optional(),
});