import { z } from 'zod';
import { AddressLabel } from '@prisma/client';
import { coordinatesSchema, indianPhoneSchema, pincodeSchema, uuidSchema } from '@/schemas/common';

export const checkServiceabilitySchema = z
  .object({
    pincode: pincodeSchema.optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    label: z.string().trim().max(120).optional(),
  })
  .refine(
    (data) =>
      Boolean(data.pincode) || (data.latitude !== undefined && data.longitude !== undefined),
    { message: 'Provide either a 6-digit PIN code or GPS coordinates' }
  );

export const addressInputSchema = z.object({
  label: z.nativeEnum(AddressLabel).default(AddressLabel.HOME),
  recipientName: z.string().trim().min(2, 'Recipient name is required').max(150),
  phone: indianPhoneSchema,
  line1: z.string().trim().min(4, 'Address line 1 is required').max(255),
  line2: z.string().trim().max(255).optional().or(z.literal('')),
  landmark: z.string().trim().max(255).optional().or(z.literal('')),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  stateCode: z.string().trim().min(2).max(10),
  pincode: pincodeSchema,
  latitude: coordinatesSchema.shape.latitude,
  longitude: coordinatesSchema.shape.longitude,
  isDefault: z.boolean().default(false),
});

export const addToCartSchema = z.object({
  variantId: uuidSchema,
  warehouseId: uuidSchema,
  quantity: z.number().int().min(1).max(50).default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(50),
});

export const applyCouponSchema = z.object({
  code: z.string().trim().min(2).max(50).toUpperCase().nullable(),
});

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(150).optional(),
  comment: z.string().trim().min(5, 'Share a short review').max(1000),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().optional().or(z.literal('')),
  gender: z.string().trim().max(20).optional().or(z.literal('')),
});
