import { z } from 'zod';
import { SYSTEM_ROLES } from '@/constants';
import { indianPhoneSchema } from '@/schemas/common';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password cannot exceed 72 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number');

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  phone: indianPhoneSchema,
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  password: passwordSchema,
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  password: z.string().min(1, 'Password is required'),
  portalRoles: z.array(z.enum(SYSTEM_ROLES)).optional(),
});

export const otpPurposeSchema = z.enum(['REGISTER', 'LOGIN', 'RESET_PASSWORD']);

export const sendOtpSchema = z.object({
  phone: indianPhoneSchema,
  purpose: otpPurposeSchema,
});

export const verifyOtpSchema = z.object({
  phone: indianPhoneSchema,
  purpose: otpPurposeSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit OTP'),
});

export const forgotPasswordSchema = z.object({
  phone: indianPhoneSchema,
});

export const resetPasswordSchema = z.object({
  phone: indianPhoneSchema,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit OTP'),
  newPassword: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SendOtpInput = z.infer<typeof sendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
