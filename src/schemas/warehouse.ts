import { z } from 'zod';
import { StockAdjustmentType, StorageZone, WarehouseStaffRole } from '@prisma/client';

export const createWarehouseLocationSchema = z.object({
  binCode: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .transform((v) => v.toUpperCase()),
  zone: z.nativeEnum(StorageZone).default(StorageZone.AMBIENT),
  aisle: z.string().trim().min(1).max(20),
  rack: z.string().trim().min(1).max(20),
  shelf: z.string().trim().min(1).max(20),
});

export const assignWarehouseStaffSchema = z.object({
  userId: z.string().uuid().optional(),
  identifier: z.string().trim().min(3).optional(),
  staffRole: z.nativeEnum(WarehouseStaffRole).default(WarehouseStaffRole.PICKER),
});

export const warehouseStockInwardSchema = z.object({
  variantId: z.string().uuid(),
  sellerId: z.string().uuid(),
  batchNumber: z.string().trim().min(2).max(64),
  mfgDate: z.string().optional(),
  expiryDate: z.string().optional(),
  quantity: z.coerce.number().int().positive().max(100000),
  unitCost: z.coerce.number().min(0).max(100000).optional(),
  binCode: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(400).optional(),
});

export const warehouseStockOutwardSchema = z.object({
  variantId: z.string().uuid(),
  sellerId: z.string().uuid(),
  quantity: z.coerce.number().int().positive().max(100000),
  referenceId: z.string().trim().max(120).optional(),
  notes: z.string().trim().min(3).max(400),
});

export const warehouseStockTransferSchema = z.object({
  fromWarehouseId: z.string().uuid().optional(),
  toWarehouseId: z.string().uuid(),
  variantId: z.string().uuid(),
  sellerId: z.string().uuid(),
  quantity: z.coerce.number().int().positive().max(100000),
  notes: z.string().trim().max(400).optional(),
});

export const warehouseTransferActionSchema = z.object({
  action: z.enum(['DISPATCH', 'RECEIVE', 'CANCEL']),
});

export const warehouseAdjustmentSchema = z.object({
  variantId: z.string().uuid(),
  sellerId: z.string().uuid(),
  adjustmentType: z.nativeEnum(StockAdjustmentType),
  quantityDelta: z.coerce.number().int().refine((v) => v !== 0, 'Quantity delta cannot be zero'),
  reason: z.string().trim().min(5).max(400),
});

export const warehouseBatchWriteOffSchema = z.object({
  batchId: z.string().uuid(),
  reason: z.string().trim().min(5).max(400).default('Expired batch write-off'),
});

export const warehouseFulfillmentTransitionSchema = z.object({
  action: z.enum(['START_PICKING', 'COMPLETE_PICKING', 'MARK_PACKED', 'READY_FOR_PICKUP']),
  notes: z.string().trim().max(400).optional(),
});
