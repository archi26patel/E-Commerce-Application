import { z } from 'zod';
import {
  ApprovalStatus,
  CommissionRuleType,
  DiscountType,
  OrderStatus,
  UserStatus,
  WarehouseStatus,
} from '@prisma/client';

export const adminUpdateCustomerStatusSchema = z.object({
  status: z.enum([UserStatus.ACTIVE, UserStatus.SUSPENDED]),
  reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(400),
});

export const adminSellerKycReviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  remarks: z.string().trim().min(5, 'Remarks must be at least 5 characters').max(400),
  documentId: z.string().uuid().optional(),
});

export const adminSellerStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(400),
});

export const adminProductApprovalSchema = z.object({
  decision: z.enum([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED]),
  remarks: z.string().trim().min(3, 'Remarks must be at least 3 characters').max(400),
});

export const adminCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(140)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  parentId: z.string().uuid().nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  defaultHsn: z.string().trim().min(4).max(20).optional().default('2106'),
  defaultGstRate: z.coerce.number().min(0).max(28),
  defaultCommissionPct: z.coerce.number().min(0).max(50),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export const adminBrandSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(140)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  logoUrl: z.string().trim().max(500).nullable().optional(),
  isVerified: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const adminWarehouseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[A-Z0-9-]+$/, 'Warehouse code must be uppercase alphanumeric with hyphens'),
  name: z.string().trim().min(3).max(150),
  addressLine: z.string().trim().min(5).max(255),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  stateCode: z.string().trim().min(2).max(10),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  serviceableRadiusKm: z.coerce.number().min(0.5).max(50),
  operatingOpenTime: z.string().trim().regex(/^\d{2}:\d{2}$/, 'Use HH:MM 24h format'),
  operatingCloseTime: z.string().trim().regex(/^\d{2}:\d{2}$/, 'Use HH:MM 24h format'),
  status: z.nativeEnum(WarehouseStatus).default(WarehouseStatus.ACTIVE),
});

export const adminInventoryAdjustSchema = z.object({
  inventoryId: z.string().uuid(),
  availableDelta: z.coerce.number().int().min(-10000).max(10000).default(0),
  reorderLevel: z.coerce.number().int().min(0).max(10000).optional(),
  binCode: z.string().trim().max(40).nullable().optional(),
  reason: z.string().trim().min(3).max(300),
});

export const adminOrderStatusUpdateSchema = z.object({
  fulfillmentOrderId: z.string().uuid().optional(),
  toStatus: z.nativeEnum(OrderStatus),
  notes: z.string().trim().min(3).max(400),
});

export const adminRefundApproveSchema = z.object({
  action: z.enum(['APPROVE_REFUND', 'REJECT_REFUND']),
  remarks: z.string().trim().min(5).max(400),
});

export const adminCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(50)
      .transform((v) => v.toUpperCase()),
    title: z.string().trim().min(3).max(150),
    description: z.string().trim().max(300).nullable().optional(),
    discountType: z.nativeEnum(DiscountType),
    discountValue: z.coerce.number().positive(),
    maxDiscountAmount: z.coerce.number().positive().nullable().optional(),
    minOrderAmount: z.coerce.number().min(0).default(0),
    usageLimitTotal: z.coerce.number().int().positive().nullable().optional(),
    usageLimitPerUser: z.coerce.number().int().positive().default(5),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    isActive: z.boolean().default(true),
  })
  .refine((data) => data.endsAt > data.startsAt, {
    message: 'Coupon end date must be after start date',
    path: ['endsAt'],
  });

export const adminCommissionRuleSchema = z.object({
  sellerId: z.string().uuid().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  ruleType: z.nativeEnum(CommissionRuleType).default(CommissionRuleType.PERCENTAGE),
  percentageRate: z.coerce.number().min(0).max(50),
  fixedFee: z.coerce.number().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export const adminGenerateSettlementSchema = z.object({
  sellerId: z.string().uuid().optional(),
});

export const adminMarkSettlementPaidSchema = z.object({
  status: z.enum(['PROCESSING', 'PAID', 'FAILED']),
  utrNumber: z.string().trim().min(6).max(64).optional(),
});

export const adminGstSettingsSchema = z.object({
  platformLegalName: z.string().trim().min(2).max(200),
  platformGstin: z.string().trim().min(10).max(20),
  platformStateCode: z.string().trim().min(2).max(10),
  invoicePrefix: z.string().trim().min(2).max(20),
  defaultGstRate: z.coerce.number().min(0).max(28),
  commissionGstRate: z.coerce.number().min(0).max(28),
});

export const adminSystemSettingsSchema = z.object({
  deliveryFeeFlat: z.coerce.number().min(0).max(500),
  freeDeliveryThreshold: z.coerce.number().min(0).max(5000),
  handlingFee: z.coerce.number().min(0).max(100),
  codMaxOrderAmount: z.coerce.number().min(0).max(50000),
  otpExpiryMinutes: z.coerce.number().int().min(1).max(60),
  maintenanceMode: z.boolean().default(false),
});

export const adminCmsBannerSchema = z.object({
  title: z.string().trim().min(2).max(150),
  subtitle: z.string().trim().max(255).nullable().optional(),
  badgeText: z.string().trim().max(60).nullable().optional(),
  bannerImageUrl: z.string().trim().max(500).nullable().optional(),
  targetUrl: z.string().trim().min(1).max(300),
  placement: z.enum(['HERO', 'PROMO_STRIP', 'CATEGORY_SPOTLIGHT']).default('HERO'),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export const adminCreateRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[A-Z0-9_]+$/, 'Role code must be UPPERCASE_WITH_UNDERSCORES'),
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().max(255).optional(),
  permissionCodes: z.array(z.string().min(1)).default([]),
});

export const adminNotificationTemplateSchema = z.object({
  templates: z
    .array(
      z.object({
        key: z.string().trim().min(2).max(80),
        channel: z.enum(['SMS', 'EMAIL', 'PUSH', 'IN_APP']),
        subject: z.string().trim().min(2).max(200),
        body: z.string().trim().min(5).max(1000),
        enabled: z.boolean(),
      })
    )
    .min(1),
});
