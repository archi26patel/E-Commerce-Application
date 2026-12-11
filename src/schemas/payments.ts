import { z } from 'zod';

export const createPaymentOrderSchema = z.object({
  orderId: z.string().uuid(),
  preferredMethod: z.enum(['upi', 'card', 'netbanking', 'wallet']).optional(),
});

export const verifyPaymentSchema = z.object({
  orderId: z.string().uuid(),
  razorpayOrderId: z.string().trim().min(5).max(120),
  razorpayPaymentId: z.string().trim().min(5).max(120),
  razorpaySignature: z.string().trim().min(10).max(255),
  methodDetail: z.enum(['upi', 'card', 'netbanking', 'wallet']).optional(),
});

export const paymentFailureSchema = z.object({
  orderId: z.string().uuid(),
  razorpayOrderId: z.string().trim().min(5).max(120).optional(),
  failureCode: z.string().trim().max(80).optional(),
  failureDescription: z.string().trim().max(300).optional(),
});

export const issueRefundSchema = z.object({
  amountRupees: z.coerce.number().positive().optional(),
  reason: z.string().trim().min(5).max(400),
});

export const taxConfigSchema = z.object({
  hsnCode: z.string().trim().min(4).max(20),
  description: z.string().trim().min(2).max(255),
  gstRate: z.coerce.number().min(0).max(28),
  isActive: z.boolean().default(true),
});
