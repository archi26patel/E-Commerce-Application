import { z } from 'zod';
import { KycDocumentType } from '@prisma/client';
import {
  gstinSchema,
  ifscSchema,
  indianPhoneSchema,
  panSchema,
  pincodeSchema,
  uuidSchema,
} from '@/schemas/common';
import { passwordSchema } from '@/schemas/auth';

export const sellerRegisterSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  phone: indianPhoneSchema,
  email: z.string().trim().email('Valid business email is required'),
  password: passwordSchema,
  storeName: z.string().trim().min(2, 'Store name is required').max(150),
});

export const sellerBusinessProfileSchema = z.object({
  legalName: z.string().trim().min(2).max(200),
  tradeName: z.string().trim().min(2).max(150),
  businessType: z.enum(['PROPRIETORSHIP', 'PARTNERSHIP', 'LLP', 'PRIVATE_LIMITED']),
  gstin: gstinSchema.optional().or(z.literal('')),
  pan: panSchema,
  fssaiNumber: z.string().trim().max(30).optional().or(z.literal('')),
  pickupAddress: z.string().trim().min(5).max(400),
  stateCode: z.string().trim().min(2).max(10),
  pincode: pincodeSchema,
  supportEmail: z.string().trim().email().optional().or(z.literal('')),
  supportPhone: indianPhoneSchema.optional().or(z.literal('')),
  bankAccountHolderName: z.string().trim().min(2).max(150),
  bankAccountNumber: z.string().trim().min(8).max(24).regex(/^\d+$/, 'Digits only'),
  ifscCode: ifscSchema,
  bankName: z.string().trim().min(2).max(120),
});

export const submitSellerKycSchema = z.object({
  documents: z
    .array(
      z.object({
        docType: z.nativeEnum(KycDocumentType),
        fileKey: z.string().trim().min(3).max(500),
        fileName: z.string().trim().min(1).max(255),
        mimeType: z.string().trim().min(3).max(100),
      })
    )
    .min(1, 'Upload at least one KYC document'),
});

export const sellerProductCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    categoryId: uuidSchema,
    brandId: uuidSchema.optional().nullable(),
    shortDescription: z.string().trim().max(300).optional(),
    description: z.string().trim().max(3000).optional(),
    hsnCode: z.string().trim().min(4).max(20).default('2106'),
    gstRate: z.number().min(0).max(28),
    isPerishable: z.boolean().default(false),
    isVeg: z.boolean().nullable().default(true),
    imageUrl: z.string().trim().min(1).max(500).default('/images/catalog/vegetables.svg'),
    variant: z.object({
      sku: z.string().trim().min(3).max(80).toUpperCase(),
      title: z.string().trim().min(1).max(120),
      unitValue: z.number().positive(),
      unitMeasure: z.string().trim().min(1).max(20),
      mrp: z.number().positive(),
      sellingPrice: z.number().positive(),
      maxOrderQty: z.number().int().min(1).max(50).default(10),
    }),
  })
  .refine((data) => data.variant.sellingPrice <= data.variant.mrp, {
    message: 'Selling price cannot exceed MRP',
    path: ['variant', 'sellingPrice'],
  });

export const sellerProductUpdateSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  shortDescription: z.string().trim().max(300).optional(),
  description: z.string().trim().max(3000).optional(),
  hsnCode: z.string().trim().min(4).max(20).optional(),
  gstRate: z.number().min(0).max(28).optional(),
  isActive: z.boolean().optional(),
  imageUrl: z.string().trim().min(1).max(500).optional(),
  variantId: uuidSchema.optional(),
  mrp: z.number().positive().optional(),
  sellingPrice: z.number().positive().optional(),
});

export const sellerStockUpdateSchema = z.object({
  warehouseId: uuidSchema,
  variantId: uuidSchema,
  quantityDelta: z
    .number()
    .int()
    .min(-10000)
    .max(10000)
    .refine((v) => v !== 0, {
      message: 'Quantity delta cannot be zero',
    }),
  binCode: z.string().trim().max(40).optional(),
});

export const sellerWarehouseToggleSchema = z.object({
  warehouseId: uuidSchema,
  isActive: z.boolean(),
});

export const sellerOrderProcessSchema = z.object({
  action: z.enum(['CONFIRM', 'FLAG_ISSUE']),
  notes: z.string().trim().max(400).optional(),
});
