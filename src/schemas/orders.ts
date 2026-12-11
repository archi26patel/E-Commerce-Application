import { z } from 'zod';
import { PaymentMethod } from '@prisma/client';

export const checkoutPreviewSchema = z.object({
  addressId: z.string().uuid('Select a valid delivery address'),
});

export const checkoutPlaceOrderSchema = z.object({
  addressId: z.string().uuid('Select a valid delivery address'),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.COD),
  idempotencyKey: z.string().trim().min(8, 'Idempotency key required').max(120),
  notes: z.string().trim().max(500).optional(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(5, 'Please share a cancellation reason').max(400),
});

export const returnRequestSchema = z.object({
  fulfillmentOrderId: z.string().uuid(),
  reason: z.string().trim().min(3).max(255),
  description: z.string().trim().max(600).optional(),
});

export const replacementRequestSchema = z.object({
  fulfillmentOrderId: z.string().uuid(),
  reason: z.string().trim().min(5).max(400),
});
