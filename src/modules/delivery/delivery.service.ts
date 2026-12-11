import {
  DeliveryAssignmentStatus,
  DeliveryDocType,
  InventoryMovementType,
  KycStatus,
  NotificationType,
  OrderStatus,
  PaymentMethod,
  PaymentState,
  Prisma,
  ReservationStatus,
  UserStatus,
  VehicleType,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/lib/errors';
import { hashPassword } from '@/lib/crypto/password';
import { generateNumericOtp, hashTokenSha256 } from '@/lib/crypto/tokens';
import { SessionService } from '@/modules/auth/session.service';
import { AuditService } from '@/modules/audit/audit.service';
import { OrderLifecycleService } from '@/modules/orders/order-lifecycle.service';
import { InvoiceCommissionService } from '@/modules/finance/invoice-commission.service';
import { NotificationService } from '@/modules/notifications/notification.service';
import { calculateDistanceKm } from '@/utils/geo';
import { roundCurrency } from '@/utils/format';
import { RealtimeBus } from '@/lib/realtime/bus';

export class DeliveryService {
  static async registerPartner(input: {
    fullName: string;
    phone: string;
    email?: string;
    password: string;
    vehicleType: VehicleType;
    vehicleNumber: string;
    licenseNumber: string;
    upiId?: string;
    assignedWarehouseId?: string;
  }) {
    const emailNormalized = input.email?.trim() ? input.email.trim().toLowerCase() : null;
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ phone: input.phone }, ...(emailNormalized ? [{ email: emailNormalized }] : [])],
      },
    });
    if (existing) {
      throw new ConflictError('An account with this phone or email already exists');
    }

    const dpRole = await prisma.role.findUnique({ where: { code: 'DELIVERY_PARTNER' } });
    if (!dpRole) {
      throw new NotFoundError('DELIVERY_PARTNER role not seeded');
    }

    const passwordHash = await hashPassword(input.password);
    const partnerCode = `DP-${Date.now().toString().slice(-6)}`;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          phone: input.phone,
          email: emailNormalized,
          passwordHash,
          isPhoneVerified: false,
          status: UserStatus.ACTIVE,
          profile: { create: { fullName: input.fullName } },
          userRoles: { create: { roleId: dpRole.id } },
        },
      });

      const partner = await tx.deliveryPartner.create({
        data: {
          userId: user.id,
          partnerCode,
          vehicleType: input.vehicleType,
          vehicleNumber: input.vehicleNumber.toUpperCase(),
          licenseNumber: input.licenseNumber.toUpperCase(),
          upiId: input.upiId || null,
          assignedWarehouseId: input.assignedWarehouseId || null,
          kycStatus: KycStatus.PENDING,
          isOnline: false,
          isAvailable: true,
        },
      });

      await tx.deliveryIncentive.createMany({
        data: [
          {
            partnerId: partner.id,
            title: 'First 5 Deliveries Streak',
            milestoneTarget: 5,
            achievedCount: 0,
            bonusAmount: 150,
            periodLabel: 'STARTER',
          },
          {
            partnerId: partner.id,
            title: 'Weekly 25 Drops Champion',
            milestoneTarget: 25,
            achievedCount: 0,
            bonusAmount: 500,
            periodLabel: 'THIS_WEEK',
          },
        ],
      });

      return { user, partner };
    });

    const { rawToken, expiresAt } = await SessionService.createSession(
      created.user.id,
      'DELIVERY_PARTNER'
    );
    await SessionService.setSessionCookie(rawToken, expiresAt);

    return {
      user: { id: created.user.id, phone: created.user.phone },
      partner: created.partner,
    };
  }

  static async resolvePartner(userId: string) {
    const partner = await prisma.deliveryPartner.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            status: true,
            profile: { select: { fullName: true } },
          },
        },
        assignedWarehouse: {
          select: { id: true, code: true, name: true, city: true, addressLine: true },
        },
        documents: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!partner) {
      throw new ForbiddenError('Delivery partner profile not found for this account');
    }
    return partner;
  }

  static async submitKyc(
    userId: string,
    input: {
      documents: Array<{
        docType: DeliveryDocType;
        fileKey: string;
        fileName: string;
        mimeType: string;
      }>;
      upiId?: string;
      vehicleNumber?: string;
      licenseNumber?: string;
    }
  ) {
    const partner = await this.resolvePartner(userId);

    const updated = await prisma.$transaction(async (tx) => {
      for (const doc of input.documents) {
        await tx.deliveryPartnerDocument.upsert({
          where: { partnerId_docType: { partnerId: partner.id, docType: doc.docType } },
          update: {
            fileKey: doc.fileKey,
            fileName: doc.fileName,
            mimeType: doc.mimeType,
            status: KycStatus.SUBMITTED,
            rejectionReason: null,
          },
          create: {
            partnerId: partner.id,
            docType: doc.docType,
            fileKey: doc.fileKey,
            fileName: doc.fileName,
            mimeType: doc.mimeType,
            status: KycStatus.SUBMITTED,
          },
        });
      }

      return tx.deliveryPartner.update({
        where: { id: partner.id },
        data: {
          kycStatus: KycStatus.SUBMITTED,
          ...(input.upiId !== undefined ? { upiId: input.upiId } : {}),
          ...(input.vehicleNumber ? { vehicleNumber: input.vehicleNumber.toUpperCase() } : {}),
          ...(input.licenseNumber ? { licenseNumber: input.licenseNumber.toUpperCase() } : {}),
        },
      });
    });

    return updated;
  }

  static async approvePartnerKyc(
    partnerId: string,
    actor: { id: string; role: string },
    decision: 'APPROVE' | 'REJECT',
    remarks?: string
  ) {
    const partner = await prisma.deliveryPartner.findUnique({ where: { id: partnerId } });
    if (!partner) {
      throw new NotFoundError('Delivery partner not found');
    }
    const nextKyc = decision === 'APPROVE' ? KycStatus.APPROVED : KycStatus.REJECTED;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.deliveryPartnerDocument.updateMany({
        where: { partnerId },
        data: {
          status: nextKyc,
          rejectionReason: decision === 'REJECT' ? (remarks ?? 'Verification failed') : null,
          reviewedBy: actor.id,
          reviewedAt: new Date(),
        },
      });
      return tx.deliveryPartner.update({
        where: { id: partnerId },
        data: { kycStatus: nextKyc },
      });
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: decision === 'APPROVE' ? 'DELIVERY_KYC_APPROVED' : 'DELIVERY_KYC_REJECTED',
      resourceType: 'delivery_partner',
      resourceId: partnerId,
      afterState: { kycStatus: nextKyc, remarks: remarks ?? null },
    });

    return updated;
  }

  static async setAvailability(
    userId: string,
    input: { isOnline: boolean; latitude?: number; longitude?: number }
  ) {
    const partner = await this.resolvePartner(userId);
    if (input.isOnline && partner.kycStatus !== KycStatus.APPROVED) {
      throw new BusinessRuleError(
        `Cannot go online while KYC status is ${partner.kycStatus}. Complete KYC verification first.`
      );
    }

    return prisma.deliveryPartner.update({
      where: { id: partner.id },
      data: {
        isOnline: input.isOnline,
        ...(input.latitude !== undefined ? { currentLat: input.latitude } : {}),
        ...(input.longitude !== undefined ? { currentLng: input.longitude } : {}),
        ...(input.latitude !== undefined && input.longitude !== undefined
          ? { lastLocationAt: new Date() }
          : {}),
      },
    });
  }

  static async pingLocation(
    userId: string,
    input: { latitude: number; longitude: number; assignmentId?: string }
  ) {
    const partner = await this.resolvePartner(userId);
    const loc = await prisma.$transaction(async (tx) => {
      await tx.deliveryPartner.update({
        where: { id: partner.id },
        data: {
          currentLat: input.latitude,
          currentLng: input.longitude,
          lastLocationAt: new Date(),
        },
      });
      return tx.deliveryLocation.create({
        data: {
          partnerId: partner.id,
          assignmentId: input.assignmentId ?? null,
          latitude: input.latitude,
          longitude: input.longitude,
        },
      });
    });

    if (input.assignmentId) {
      const assignment = await prisma.deliveryAssignment.findUnique({
        where: { id: input.assignmentId },
        include: { fulfillmentOrder: { select: { parentOrderId: true } } },
      });
      if (assignment) {
        RealtimeBus.publish(
          `order:${assignment.fulfillmentOrder.parentOrderId}`,
          'DELIVERY_LOCATION_UPDATED',
          {
            assignmentId: assignment.id,
            partnerId: partner.id,
            latitude: input.latitude,
            longitude: input.longitude,
          }
        );
      }
    }

    return loc;
  }

  static async updateProfile(
    userId: string,
    input: { vehicleType?: VehicleType; vehicleNumber?: string; upiId?: string }
  ) {
    const partner = await this.resolvePartner(userId);
    return prisma.deliveryPartner.update({
      where: { id: partner.id },
      data: {
        ...(input.vehicleType ? { vehicleType: input.vehicleType } : {}),
        ...(input.vehicleNumber ? { vehicleNumber: input.vehicleNumber.toUpperCase() } : {}),
        ...(input.upiId !== undefined ? { upiId: input.upiId } : {}),
      },
    });
  }

  static async assignOrderToPartner(
    fulfillmentOrderId: string,
    requestedPartnerId?: string
  ): Promise<{ assignmentId: string; partnerId: string; deliveryOtpPreview: string | null }> {
    const fo = await prisma.fulfillmentOrder.findUnique({
      where: { id: fulfillmentOrderId },
      include: {
        warehouse: true,
        parentOrder: { include: { address: true } },
      },
    });
    if (!fo) {
      throw new NotFoundError('Fulfillment order not found');
    }
    if (!['READY_FOR_PICKUP', 'PACKED'].includes(fo.status)) {
      throw new BusinessRuleError(
        `Consignment must be PACKED or READY_FOR_PICKUP before rider assignment (current: ${fo.status})`
      );
    }

    const candidates = await prisma.deliveryPartner.findMany({
      where: {
        ...(requestedPartnerId ? { id: requestedPartnerId } : {}),
        kycStatus: KycStatus.APPROVED,
        isOnline: true,
        isAvailable: true,
      },
      orderBy: { completedDeliveries: 'asc' },
    });

    if (candidates.length === 0) {
      throw new BusinessRuleError('No eligible online & available delivery partner found');
    }

    const whLat = Number(fo.warehouse.latitude);
    const whLng = Number(fo.warehouse.longitude);
    const custLat = fo.parentOrder.address ? Number(fo.parentOrder.address.latitude) : whLat;
    const custLng = fo.parentOrder.address ? Number(fo.parentOrder.address.longitude) : whLng;

    const scored = candidates
      .map((p) => {
        const pLat = p.currentLat ? Number(p.currentLat) : whLat;
        const pLng = p.currentLng ? Number(p.currentLng) : whLng;
        return {
          partner: p,
          pickupDistKm: roundCurrency(calculateDistanceKm(pLat, pLng, whLat, whLng)),
        };
      })
      .sort((a, b) => a.pickupDistKm - b.pickupDistKm);

    const chosen = scored[0]!;
    const deliveryDistanceKm = roundCurrency(calculateDistanceKm(whLat, whLng, custLat, custLng));
    const payoutAmount = roundCurrency(25 + Math.max(10, Math.round(deliveryDistanceKm * 8)));

    let freshOtp: string | null = null;
    let otpHashToSet = fo.deliveryOtpHash;
    if (!otpHashToSet) {
      freshOtp = generateNumericOtp(4);
      otpHashToSet = hashTokenSha256(freshOtp);
    }

    try {
      const created = await prisma.$transaction(async (tx) => {
        const assignment = await tx.deliveryAssignment.create({
          data: {
            fulfillmentOrderId: fo.id,
            partnerId: chosen.partner.id,
            status: DeliveryAssignmentStatus.OFFERED,
            pickupDistanceKm: chosen.pickupDistKm,
            deliveryDistanceKm,
            payoutAmount,
          },
        });

        await tx.deliveryStatusHistory.create({
          data: {
            assignmentId: assignment.id,
            toStatus: DeliveryAssignmentStatus.OFFERED,
            notes: `Auto-matched nearest rider ${chosen.partner.partnerCode} (${chosen.pickupDistKm} km away)`,
          },
        });

        await tx.fulfillmentOrder.update({
          where: { id: fo.id },
          data: {
            status: OrderStatus.ASSIGNED_TO_DELIVERY,
            ...(fo.deliveryOtpHash ? {} : { deliveryOtpHash: otpHashToSet }),
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            parentOrderId: fo.parentOrderId,
            fulfillmentOrderId: fo.id,
            fromStatus: fo.status,
            toStatus: OrderStatus.ASSIGNED_TO_DELIVERY,
            actorRole: 'SYSTEM',
            notes: `Assigned to delivery partner ${chosen.partner.partnerCode}`,
          },
        });

        return assignment;
      });

      return {
        assignmentId: created.id,
        partnerId: chosen.partner.id,
        deliveryOtpPreview: freshOtp,
      };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictError('An active delivery assignment already exists for this consignment');
      }
      throw err;
    }
  }

  static async respondToAssignment(
    userId: string,
    assignmentId: string,
    decision: 'ACCEPT' | 'REJECT',
    reason?: string
  ) {
    const partner = await this.resolvePartner(userId);

    const result = await prisma.$transaction(async (tx) => {
      const assignment = await tx.deliveryAssignment.findUnique({
        where: { id: assignmentId },
        include: { fulfillmentOrder: true },
      });
      if (!assignment || assignment.partnerId !== partner.id) {
        throw new NotFoundError('Delivery assignment not found');
      }
      if (assignment.status !== DeliveryAssignmentStatus.OFFERED) {
        throw new BusinessRuleError(
          `Assignment can only be accepted/rejected when OFFERED (current: ${assignment.status})`
        );
      }

      if (decision === 'ACCEPT') {
        const next = await tx.deliveryAssignment.update({
          where: { id: assignmentId },
          data: {
            status: DeliveryAssignmentStatus.ACCEPTED,
            acceptedAt: new Date(),
          },
        });
        await tx.deliveryPartner.update({
          where: { id: partner.id },
          data: { isAvailable: false },
        });
        await tx.deliveryStatusHistory.create({
          data: {
            assignmentId,
            fromStatus: DeliveryAssignmentStatus.OFFERED,
            toStatus: DeliveryAssignmentStatus.ACCEPTED,
            notes: 'Partner accepted assignment',
          },
        });
        return { next, parentOrderId: assignment.fulfillmentOrder.parentOrderId, warehouseId: assignment.fulfillmentOrder.warehouseId };
      }

      const next = await tx.deliveryAssignment.update({
        where: { id: assignmentId },
        data: {
          status: DeliveryAssignmentStatus.REJECTED,
          rejectionReason: reason ?? 'Partner declined',
        },
      });
      await tx.fulfillmentOrder.update({
        where: { id: assignment.fulfillmentOrderId },
        data: { status: OrderStatus.READY_FOR_PICKUP },
      });
      await tx.deliveryStatusHistory.create({
        data: {
          assignmentId,
          fromStatus: DeliveryAssignmentStatus.OFFERED,
          toStatus: DeliveryAssignmentStatus.REJECTED,
          notes: reason ?? 'Declined by delivery partner',
        },
      });
      return { next, parentOrderId: assignment.fulfillmentOrder.parentOrderId, warehouseId: assignment.fulfillmentOrder.warehouseId };
    });

    RealtimeBus.publish(`order:${result.parentOrderId}`, 'DELIVERY_STATUS_UPDATED', {
      assignmentId,
      partnerId: partner.id,
      status: result.next.status,
    });
    RealtimeBus.publish(`warehouse:${result.warehouseId}`, 'DELIVERY_STATUS_UPDATED', {
      assignmentId,
      partnerId: partner.id,
      status: result.next.status,
    });
    RealtimeBus.publish(`delivery:${partner.id}`, 'DELIVERY_STATUS_UPDATED', {
      assignmentId,
      status: result.next.status,
    });

    return result.next;
  }

  static async updateTransitStatus(
    userId: string,
    assignmentId: string,
    status: 'PICKED_UP' | 'OUT_FOR_DELIVERY',
    coords?: { latitude?: number; longitude?: number },
    notes?: string
  ) {
    const partner = await this.resolvePartner(userId);

    const result = await prisma.$transaction(async (tx) => {
      const assignment = await tx.deliveryAssignment.findUnique({
        where: { id: assignmentId },
        include: { fulfillmentOrder: true },
      });
      if (!assignment || assignment.partnerId !== partner.id) {
        throw new NotFoundError('Delivery assignment not found');
      }

      const allowedFrom: Record<string, DeliveryAssignmentStatus[]> = {
        PICKED_UP: [DeliveryAssignmentStatus.ACCEPTED],
        OUT_FOR_DELIVERY: [DeliveryAssignmentStatus.PICKED_UP, DeliveryAssignmentStatus.ACCEPTED],
      };

      if (!allowedFrom[status]?.includes(assignment.status)) {
        throw new BusinessRuleError(
          `Cannot move assignment from ${assignment.status} to ${status}`
        );
      }

      const nextStatus =
        status === 'PICKED_UP'
          ? DeliveryAssignmentStatus.PICKED_UP
          : DeliveryAssignmentStatus.OUT_FOR_DELIVERY;

      const nextOrderStatus =
        status === 'PICKED_UP' ? OrderStatus.PICKED_UP : OrderStatus.OUT_FOR_DELIVERY;

      const updated = await tx.deliveryAssignment.update({
        where: { id: assignmentId },
        data: {
          status: nextStatus,
          ...(status === 'PICKED_UP' ? { pickedUpAt: new Date() } : {}),
        },
      });

      await tx.fulfillmentOrder.update({
        where: { id: assignment.fulfillmentOrderId },
        data: { status: nextOrderStatus },
      });

      await OrderLifecycleService.syncParentOrderStatus(
        tx,
        assignment.fulfillmentOrder.parentOrderId
      );

      await tx.deliveryStatusHistory.create({
        data: {
          assignmentId,
          fromStatus: assignment.status,
          toStatus: nextStatus,
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
          notes: notes ?? `Partner marked ${status}`,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: assignment.fulfillmentOrder.parentOrderId,
          fulfillmentOrderId: assignment.fulfillmentOrderId,
          fromStatus: assignment.fulfillmentOrder.status,
          toStatus: nextOrderStatus,
          actorId: userId,
          actorRole: 'DELIVERY_PARTNER',
          notes: notes ?? `Rider marked ${status}`,
        },
      });

      if (coords?.latitude !== undefined && coords?.longitude !== undefined) {
        await tx.deliveryLocation.create({
          data: {
            partnerId: partner.id,
            assignmentId,
            latitude: coords.latitude,
            longitude: coords.longitude,
          },
        });
      }

      return { updated, parentOrderId: assignment.fulfillmentOrder.parentOrderId, nextOrderStatus };
    });

    RealtimeBus.publish(`order:${result.parentOrderId}`, 'DELIVERY_STATUS_UPDATED', {
      assignmentId,
      partnerId: partner.id,
      status: result.updated.status,
      orderStatus: result.nextOrderStatus,
    });
    RealtimeBus.publish(`order:${result.parentOrderId}`, 'ORDER_STATUS_UPDATED', {
      orderId: result.parentOrderId,
      status: result.nextOrderStatus,
    });
    RealtimeBus.publish(`delivery:${partner.id}`, 'DELIVERY_STATUS_UPDATED', {
      assignmentId,
      status: result.updated.status,
    });

    return result.updated;
  }

  static async verifyOtpAndComplete(
    userId: string,
    assignmentId: string,
    input: { otp: string; codCollected: boolean; latitude?: number; longitude?: number }
  ) {
    const partner = await this.resolvePartner(userId);
    const assignment = await prisma.deliveryAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        fulfillmentOrder: {
          include: {
            parentOrder: true,
          },
        },
      },
    });

    if (!assignment || assignment.partnerId !== partner.id) {
      throw new NotFoundError('Delivery assignment not found');
    }

    if (
      !['ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(assignment.status)
    ) {
      throw new BusinessRuleError(
        `Cannot complete delivery from assignment status ${assignment.status}`
      );
    }

    if (assignment.otpAttempts >= 5) {
      throw new BusinessRuleError('Maximum OTP verification attempts exceeded');
    }

    if (
      assignment.fulfillmentOrder.parentOrder.paymentMethod === PaymentMethod.COD &&
      !input.codCollected
    ) {
      throw new ValidationError('Confirm Cash-on-Delivery collection before completing handover');
    }

    const expectedHash = assignment.fulfillmentOrder.deliveryOtpHash;
    const submittedHash = hashTokenSha256(input.otp);

    if (!expectedHash || expectedHash !== submittedHash) {
      const nextAttempts = assignment.otpAttempts + 1;
      await prisma.deliveryAssignment.update({
        where: { id: assignmentId },
        data: { otpAttempts: nextAttempts },
      });
      throw new ValidationError(
        `Invalid delivery OTP. ${Math.max(0, 5 - nextAttempts)} attempts remaining.`
      );
    }

    const payoutAmount = Number(assignment.payoutAmount);
    const baseFee = 25;
    const distanceFee = Math.max(0, roundCurrency(payoutAmount - baseFee));

    return prisma.$transaction(async (tx) => {
      const completed = await tx.deliveryAssignment.update({
        where: { id: assignmentId },
        data: {
          status: DeliveryAssignmentStatus.DELIVERED,
          deliveredAt: new Date(),
        },
      });

      await tx.fulfillmentOrder.update({
        where: { id: assignment.fulfillmentOrderId },
        data: { status: OrderStatus.DELIVERED, deliveredAt: new Date() },
      });

      // Consume active inventory reservations for this consignment
      const activeReservations = await tx.inventoryReservation.findMany({
        where: {
          fulfillmentOrderId: assignment.fulfillmentOrderId,
          status: ReservationStatus.ACTIVE,
        },
      });
      for (const res of activeReservations) {
        const lockedInv = await tx.$queryRaw<
          Array<{ id: string; available_quantity: number; reserved_quantity: number }>
        >(Prisma.sql`
          SELECT id, available_quantity, reserved_quantity
          FROM warehouse_inventory
          WHERE warehouse_id = ${res.warehouseId}::uuid
            AND variant_id = ${res.variantId}::uuid
            AND seller_id = ${res.sellerId}::uuid
          FOR UPDATE
        `);
        const inv = lockedInv[0];
        if (inv && inv.reserved_quantity >= res.quantity) {
          await tx.warehouseInventory.update({
            where: { id: inv.id },
            data: {
              reservedQuantity: { decrement: res.quantity },
              totalQuantity: { decrement: res.quantity },
            },
          });
          await tx.inventoryMovement.create({
            data: {
              warehouseId: res.warehouseId,
              variantId: res.variantId,
              sellerId: res.sellerId,
              movementType: InventoryMovementType.DEDUCT,
              quantityDelta: -res.quantity,
              beforeAvailable: inv.available_quantity,
              afterAvailable: inv.available_quantity,
              referenceType: 'ORDER_DELIVERED',
              referenceId: assignment.fulfillmentOrder.childOrderNumber,
              notes: 'Deducted reserved inventory on confirmed delivery',
              actorId: userId,
            },
          });
        }
        await tx.inventoryReservation.update({
          where: { id: res.id },
          data: { status: ReservationStatus.CONSUMED },
        });
      }

      const syncedParent = await OrderLifecycleService.syncParentOrderStatus(
        tx,
        assignment.fulfillmentOrder.parentOrderId
      );
      if (
        syncedParent.status === OrderStatus.DELIVERED &&
        assignment.fulfillmentOrder.parentOrder.paymentMethod === PaymentMethod.COD
      ) {
        await tx.order.update({
          where: { id: assignment.fulfillmentOrder.parentOrderId },
          data: { paymentStatus: PaymentState.PAID },
        });
      }

      await tx.deliveryStatusHistory.create({
        data: {
          assignmentId,
          fromStatus: assignment.status,
          toStatus: DeliveryAssignmentStatus.DELIVERED,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          notes: 'Delivered with customer 4-digit OTP verification',
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: assignment.fulfillmentOrder.parentOrderId,
          fulfillmentOrderId: assignment.fulfillmentOrderId,
          fromStatus: assignment.fulfillmentOrder.status,
          toStatus: OrderStatus.DELIVERED,
          actorId: userId,
          actorRole: 'DELIVERY_PARTNER',
          notes: 'Order delivered and OTP verified',
        },
      });

      await InvoiceCommissionService.generateInvoiceAndCommission(
        assignment.fulfillmentOrderId,
        tx
      );

      const earning = await tx.deliveryEarning.create({
        data: {
          partnerId: partner.id,
          assignmentId,
          baseFee,
          distanceFee,
          surgeBonus: 0,
          tipAmount: 0,
          totalAmount: payoutAmount,
          status: 'CREDITED',
        },
      });

      await tx.deliveryPartner.update({
        where: { id: partner.id },
        data: {
          completedDeliveries: { increment: 1 },
          totalEarnings: { increment: payoutAmount },
          isAvailable: true,
        },
      });

      const incentives = await tx.deliveryIncentive.findMany({
        where: { partnerId: partner.id, isUnlocked: false },
      });
      for (const inc of incentives) {
        const nextCount = inc.achievedCount + 1;
        const unlocked = nextCount >= inc.milestoneTarget;
        await tx.deliveryIncentive.update({
          where: { id: inc.id },
          data: {
            achievedCount: nextCount,
            isUnlocked: unlocked,
            unlockedAt: unlocked ? new Date() : null,
          },
        });
      }

      return { assignment: completed, earning };
    }).then(async (result) => {
      RealtimeBus.publish(`order:${assignment.fulfillmentOrder.parentOrderId}`, 'ORDER_STATUS_UPDATED', {
        orderId: assignment.fulfillmentOrder.parentOrderId,
        fulfillmentOrderId: assignment.fulfillmentOrderId,
        status: OrderStatus.DELIVERED,
      });
      RealtimeBus.publish(`order:${assignment.fulfillmentOrder.parentOrderId}`, 'DELIVERY_STATUS_UPDATED', {
        assignmentId,
        partnerId: partner.id,
        status: DeliveryAssignmentStatus.DELIVERED,
      });
      RealtimeBus.publish(
        `user:${assignment.fulfillmentOrder.parentOrder.userId}`,
        'ORDER_STATUS_UPDATED',
        {
          orderId: assignment.fulfillmentOrder.parentOrderId,
          status: OrderStatus.DELIVERED,
        }
      );
      RealtimeBus.publish(`delivery:${partner.id}`, 'DELIVERY_STATUS_UPDATED', {
        assignmentId,
        status: DeliveryAssignmentStatus.DELIVERED,
      });
      RealtimeBus.publish('admin:feed', 'ORDER_STATUS_UPDATED', {
        orderId: assignment.fulfillmentOrder.parentOrderId,
        status: OrderStatus.DELIVERED,
      });
      await NotificationService.notifyUser({
        userId: assignment.fulfillmentOrder.parentOrder.userId,
        type: NotificationType.DELIVERY,
        title: `Order ${assignment.fulfillmentOrder.parentOrder.orderNumber} Delivered`,
        body: `Handed over via OTP verification. Download your GST tax invoice from Order Details.`,
        linkUrl: `/account/orders/${assignment.fulfillmentOrder.parentOrderId}`,
      }).catch(() => null);
      return result;
    });
  }

  static async getDashboardData(userId: string) {
    const partner = await this.resolvePartner(userId);
    const [activeAssignments, recentEarnings, incentives] = await Promise.all([
      prisma.deliveryAssignment.findMany({
        where: {
          partnerId: partner.id,
          status: {
            in: [
              DeliveryAssignmentStatus.OFFERED,
              DeliveryAssignmentStatus.ACCEPTED,
              DeliveryAssignmentStatus.PICKED_UP,
              DeliveryAssignmentStatus.OUT_FOR_DELIVERY,
            ],
          },
        },
        orderBy: { createdAt: 'desc' },
        include: {
          fulfillmentOrder: {
            include: {
              warehouse: true,
              items: true,
              parentOrder: { include: { address: true } },
            },
          },
        },
      }),
      prisma.deliveryEarning.findMany({
        where: { partnerId: partner.id },
        orderBy: { earnedAt: 'desc' },
        take: 10,
      }),
      prisma.deliveryIncentive.findMany({
        where: { partnerId: partner.id },
        orderBy: { milestoneTarget: 'asc' },
      }),
    ]);

    return {
      partner: {
        id: partner.id,
        partnerCode: partner.partnerCode,
        fullName: partner.user.profile?.fullName ?? 'Delivery Partner',
        phone: partner.user.phone,
        vehicleType: partner.vehicleType,
        vehicleNumber: partner.vehicleNumber,
        licenseNumber: partner.licenseNumber,
        kycStatus: partner.kycStatus,
        isOnline: partner.isOnline,
        isAvailable: partner.isAvailable,
        ratingAvg: Number(partner.ratingAvg),
        completedDeliveries: partner.completedDeliveries,
        totalEarnings: Number(partner.totalEarnings),
        upiId: partner.upiId,
        currentLat: partner.currentLat ? Number(partner.currentLat) : null,
        currentLng: partner.currentLng ? Number(partner.currentLng) : null,
        documents: partner.documents,
        assignedWarehouse: partner.assignedWarehouse,
      },
      activeAssignments: activeAssignments.map((a) => ({
        id: a.id,
        status: a.status,
        pickupDistanceKm: Number(a.pickupDistanceKm),
        deliveryDistanceKm: Number(a.deliveryDistanceKm),
        payoutAmount: Number(a.payoutAmount),
        childOrderNumber: a.fulfillmentOrder.childOrderNumber,
        parentOrderNumber: a.fulfillmentOrder.parentOrder.orderNumber,
        paymentMethod: a.fulfillmentOrder.parentOrder.paymentMethod,
        collectCashAmount:
          a.fulfillmentOrder.parentOrder.paymentMethod === 'COD'
            ? Number(a.fulfillmentOrder.totalAmount)
            : 0,
        warehouse: {
          name: a.fulfillmentOrder.warehouse.name,
          code: a.fulfillmentOrder.warehouse.code,
          address: a.fulfillmentOrder.warehouse.addressLine,
          city: a.fulfillmentOrder.warehouse.city,
          lat: Number(a.fulfillmentOrder.warehouse.latitude),
          lng: Number(a.fulfillmentOrder.warehouse.longitude),
        },
        customerAddress: a.fulfillmentOrder.parentOrder.address
          ? {
              recipientName: a.fulfillmentOrder.parentOrder.address.recipientName,
              phone: a.fulfillmentOrder.parentOrder.address.phone,
              line1: a.fulfillmentOrder.parentOrder.address.line1,
              city: a.fulfillmentOrder.parentOrder.address.city,
              pincode: a.fulfillmentOrder.parentOrder.address.pincode,
              lat: Number(a.fulfillmentOrder.parentOrder.address.latitude),
              lng: Number(a.fulfillmentOrder.parentOrder.address.longitude),
            }
          : null,
        itemCount: a.fulfillmentOrder.items.reduce((s, i) => s + i.quantity, 0),
        offeredAt: a.offeredAt.toISOString(),
      })),
      recentEarnings: recentEarnings.map((e) => ({
        id: e.id,
        baseFee: Number(e.baseFee),
        distanceFee: Number(e.distanceFee),
        surgeBonus: Number(e.surgeBonus),
        tipAmount: Number(e.tipAmount),
        totalAmount: Number(e.totalAmount),
        status: e.status,
        earnedAt: e.earnedAt.toISOString(),
      })),
      incentives: incentives.map((inc) => ({
        ...inc,
        bonusAmount: Number(inc.bonusAmount),
        unlockedAt: inc.unlockedAt?.toISOString() ?? null,
      })),
    };
  }

  static async getAssignmentDetail(userId: string, assignmentId: string) {
    const partner = await this.resolvePartner(userId);
    const a = await prisma.deliveryAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        statusHistory: { orderBy: { createdAt: 'desc' } },
        fulfillmentOrder: {
          include: {
            warehouse: true,
            items: true,
            parentOrder: { include: { address: true } },
          },
        },
      },
    });
    if (!a || a.partnerId !== partner.id) {
      throw new NotFoundError('Delivery assignment not found');
    }

    return {
      id: a.id,
      status: a.status,
      otpAttempts: a.otpAttempts,
      pickupDistanceKm: Number(a.pickupDistanceKm),
      deliveryDistanceKm: Number(a.deliveryDistanceKm),
      payoutAmount: Number(a.payoutAmount),
      childOrderNumber: a.fulfillmentOrder.childOrderNumber,
      parentOrderNumber: a.fulfillmentOrder.parentOrder.orderNumber,
      paymentMethod: a.fulfillmentOrder.parentOrder.paymentMethod,
      collectCashAmount:
        a.fulfillmentOrder.parentOrder.paymentMethod === 'COD'
          ? Number(a.fulfillmentOrder.totalAmount)
          : 0,
      warehouse: {
        name: a.fulfillmentOrder.warehouse.name,
        code: a.fulfillmentOrder.warehouse.code,
        address: a.fulfillmentOrder.warehouse.addressLine,
        city: a.fulfillmentOrder.warehouse.city,
        lat: Number(a.fulfillmentOrder.warehouse.latitude),
        lng: Number(a.fulfillmentOrder.warehouse.longitude),
      },
      customerAddress: a.fulfillmentOrder.parentOrder.address
        ? {
            recipientName: a.fulfillmentOrder.parentOrder.address.recipientName,
            phone: a.fulfillmentOrder.parentOrder.address.phone,
            line1: a.fulfillmentOrder.parentOrder.address.line1,
            city: a.fulfillmentOrder.parentOrder.address.city,
            pincode: a.fulfillmentOrder.parentOrder.address.pincode,
            lat: Number(a.fulfillmentOrder.parentOrder.address.latitude),
            lng: Number(a.fulfillmentOrder.parentOrder.address.longitude),
          }
        : null,
      items: a.fulfillmentOrder.items.map((i) => ({
        id: i.id,
        sku: i.sku,
        productName: i.productName,
        variantTitle: i.variantTitle,
        quantity: i.quantity,
      })),
      statusHistory: a.statusHistory.map((h) => ({
        id: h.id,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        notes: h.notes,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  }

  static async getHistory(userId: string) {
    const partner = await this.resolvePartner(userId);
    const list = await prisma.deliveryAssignment.findMany({
      where: { partnerId: partner.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        fulfillmentOrder: {
          include: {
            warehouse: { select: { code: true, name: true } },
            parentOrder: {
              select: {
                orderNumber: true,
                address: { select: { city: true, pincode: true } },
              },
            },
          },
        },
        earning: true,
      },
    });

    return list.map((a) => ({
      id: a.id,
      childOrderNumber: a.fulfillmentOrder.childOrderNumber,
      warehouseCode: a.fulfillmentOrder.warehouse.code,
      dropZone: `${a.fulfillmentOrder.parentOrder.address?.city ?? '—'} (${a.fulfillmentOrder.parentOrder.address?.pincode ?? '—'})`,
      distanceKm: Number(a.deliveryDistanceKm),
      payoutAmount: Number(a.earning?.totalAmount ?? a.payoutAmount),
      status: a.status,
      deliveredAt: a.deliveredAt?.toISOString() ?? a.updatedAt.toISOString(),
    }));
  }
}
