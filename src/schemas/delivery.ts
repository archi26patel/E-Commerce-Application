import { z } from 'zod';
import { DeliveryDocType, VehicleType } from '@prisma/client';

export const deliveryRegisterSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(8).max(72),
  vehicleType: z.nativeEnum(VehicleType).default(VehicleType.EV_SCOOTER),
  vehicleNumber: z.string().trim().min(4).max(30),
  licenseNumber: z.string().trim().min(5).max(40),
  upiId: z.string().trim().max(120).optional(),
  assignedWarehouseId: z.string().uuid().optional(),
});

export const deliveryKycSchema = z.object({
  documents: z
    .array(
      z.object({
        docType: z.nativeEnum(DeliveryDocType),
        fileKey: z.string().trim().min(3).max(500),
        fileName: z.string().trim().min(2).max(255),
        mimeType: z.string().trim().min(3).max(100),
      })
    )
    .min(1),
  upiId: z.string().trim().max(120).optional(),
  vehicleNumber: z.string().trim().min(4).max(30).optional(),
  licenseNumber: z.string().trim().min(5).max(40).optional(),
});

export const deliveryAvailabilitySchema = z.object({
  isOnline: z.boolean(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
});

export const deliveryLocationPingSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  assignmentId: z.string().uuid().optional(),
});

export const deliveryAssignmentCreateSchema = z.object({
  fulfillmentOrderId: z.string().uuid(),
  partnerId: z.string().uuid().optional(),
});

export const deliveryDecisionSchema = z.object({
  decision: z.enum(['ACCEPT', 'REJECT']),
  reason: z.string().trim().max(300).optional(),
});

export const deliveryStatusUpdateSchema = z.object({
  status: z.enum(['PICKED_UP', 'OUT_FOR_DELIVERY']),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  notes: z.string().trim().max(300).optional(),
});

export const deliveryOtpVerifySchema = z.object({
  otp: z.string().trim().regex(/^\d{4}$/, 'Enter 4-digit customer delivery OTP'),
  codCollected: z.boolean().optional().default(true),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
});

export const deliveryProfileUpdateSchema = z.object({
  vehicleType: z.nativeEnum(VehicleType).optional(),
  vehicleNumber: z.string().trim().min(4).max(30).optional(),
  upiId: z.string().trim().max(120).optional(),
});
