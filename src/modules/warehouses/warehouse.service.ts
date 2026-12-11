import {
  InventoryMovementType,
  OrderStatus,
  Prisma,
  StockAdjustmentType,
  StockTransferStatus,
  StorageZone,
  WarehouseStaffRole,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, ConflictError, ForbiddenError, NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';
import { RealtimeBus } from '@/lib/realtime/bus';

export class WarehouseService {
  static async resolveStaffContext(userId: string, requestedWarehouseId?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true } },
        warehouseStaff: {
          where: { isActive: true },
          include: { warehouse: true },
        },
      },
    });
    if (!user) {
      throw new ForbiddenError('User not found');
    }

    const roles = user.userRoles.map((ur) => ur.role.code);
    const isAdmin = roles.includes('SUPER_ADMIN') || roles.includes('ADMIN');

    if (user.warehouseStaff.length > 0) {
      const assigned = requestedWarehouseId
        ? user.warehouseStaff.find((ws) => ws.warehouseId === requestedWarehouseId)
        : user.warehouseStaff[0];
      if (!assigned && !isAdmin) {
        throw new ForbiddenError('You are not assigned to this dark store');
      }
      if (assigned) {
        return {
          warehouse: assigned.warehouse,
          staffRole: assigned.staffRole,
          isAdmin,
        };
      }
    }

    if (isAdmin) {
      const wh = requestedWarehouseId
        ? await prisma.warehouse.findUnique({ where: { id: requestedWarehouseId } })
        : await prisma.warehouse.findFirst({ orderBy: { code: 'asc' } });
      if (!wh) {
        throw new NotFoundError('No dark store available');
      }
      return { warehouse: wh, staffRole: WarehouseStaffRole.MANAGER, isAdmin: true };
    }

    throw new ForbiddenError('No active dark store assignment found for your account');
  }

  static async getDashboardData(userId: string, warehouseIdOverride?: string) {
    const ctx = await this.resolveStaffContext(userId, warehouseIdOverride);
    const whId = ctx.warehouse.id;
    const now = new Date();
    const inSevenDays = new Date(Date.now() + 7 * 86400000);

    const [
      orders,
      inventories,
      expiringSoonCount,
      expiredCount,
      recentMovements,
      allWarehouses,
    ] = await Promise.all([
      prisma.fulfillmentOrder.findMany({
        where: {
          warehouseId: whId,
          status: {
            in: [
              'PLACED',
              'CONFIRMED',
              'PROCESSING',
              'PICKING',
              'PACKED',
              'READY_FOR_PICKUP',
            ],
          },
        },
        orderBy: { createdAt: 'asc' },
        include: {
          parentOrder: {
            select: {
              orderNumber: true,
              paymentMethod: true,
              placedAt: true,
              address: { select: { recipientName: true, pincode: true, city: true } },
            },
          },
          items: true,
        },
      }),
      prisma.warehouseInventory.findMany({
        where: { warehouseId: whId },
        include: {
          variant: { include: { product: { select: { id: true, name: true } } } },
          seller: { select: { id: true, storeName: true } },
        },
        orderBy: { availableQuantity: 'asc' },
      }),
      prisma.stockBatch.count({
        where: {
          warehouseId: whId,
          isExpiredWriteOff: false,
          quantityRemaining: { gt: 0 },
          expiryDate: { gte: now, lte: inSevenDays },
        },
      }),
      prisma.stockBatch.count({
        where: {
          warehouseId: whId,
          isExpiredWriteOff: false,
          quantityRemaining: { gt: 0 },
          expiryDate: { lt: now },
        },
      }),
      prisma.inventoryMovement.findMany({
        where: { warehouseId: whId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          variant: {
            include: { product: { select: { name: true } } },
          },
        },
      }),
      prisma.warehouse.findMany({
        orderBy: { code: 'asc' },
        select: { id: true, code: true, name: true, city: true },
      }),
    ]);

    const lowStockItems = inventories.filter((i) => i.availableQuantity <= i.reorderLevel);

    return {
      warehouse: {
        ...ctx.warehouse,
        latitude: Number(ctx.warehouse.latitude),
        longitude: Number(ctx.warehouse.longitude),
        serviceableRadiusKm: Number(ctx.warehouse.serviceableRadiusKm),
      },
      staffRole: ctx.staffRole,
      allWarehouses,
      kpis: {
        incomingCount: orders.filter((o) =>
          ['PLACED', 'CONFIRMED', 'PROCESSING'].includes(o.status)
        ).length,
        pickingCount: orders.filter((o) => o.status === 'PICKING').length,
        packedCount: orders.filter((o) => o.status === 'PACKED').length,
        readyForPickupCount: orders.filter((o) => o.status === 'READY_FOR_PICKUP').length,
        lowStockCount: lowStockItems.length,
        expiringSoonCount,
        expiredCount,
        totalAvailableUnits: inventories.reduce((s, i) => s + i.availableQuantity, 0),
        totalReservedUnits: inventories.reduce((s, i) => s + i.reservedQuantity, 0),
      },
      orders: orders.map((o) => ({
        id: o.id,
        childOrderNumber: o.childOrderNumber,
        parentOrderNumber: o.parentOrder.orderNumber,
        status: o.status,
        totalAmount: Number(o.totalAmount),
        itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
        recipientName: o.parentOrder.address?.recipientName ?? 'Customer',
        pincode: o.parentOrder.address?.pincode ?? '—',
        createdAt: o.createdAt.toISOString(),
      })),
      lowStockItems: lowStockItems.slice(0, 10).map((i) => ({
        id: i.id,
        sku: i.variant.sku,
        productName: i.variant.product.name,
        variantTitle: i.variant.title,
        availableQuantity: i.availableQuantity,
        reorderLevel: i.reorderLevel,
        binCode: i.binCode,
      })),
      recentMovements: recentMovements.map((m) => ({
        id: m.id,
        movementType: m.movementType,
        quantityDelta: m.quantityDelta,
        beforeAvailable: m.beforeAvailable,
        afterAvailable: m.afterAvailable,
        sku: m.variant.sku,
        productName: m.variant.product.name,
        notes: m.notes,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  static async listLocations(userId: string) {
    const ctx = await this.resolveStaffContext(userId);
    const locations = await prisma.warehouseLocation.findMany({
      where: { warehouseId: ctx.warehouse.id },
      orderBy: [{ zone: 'asc' }, { binCode: 'asc' }],
      include: { _count: { select: { inventories: true } } },
    });
    return { warehouse: ctx.warehouse, locations };
  }

  static async createLocation(
    userId: string,
    input: { binCode: string; zone: StorageZone; aisle: string; rack: string; shelf: string }
  ) {
    const ctx = await this.resolveStaffContext(userId);
    const existing = await prisma.warehouseLocation.findUnique({
      where: { warehouseId_binCode: { warehouseId: ctx.warehouse.id, binCode: input.binCode } },
    });
    if (existing) {
      throw new ConflictError(`Bin "${input.binCode}" already exists in this warehouse`);
    }
    return prisma.warehouseLocation.create({
      data: {
        warehouseId: ctx.warehouse.id,
        ...input,
      },
    });
  }

  static async listStaff(userId: string) {
    const ctx = await this.resolveStaffContext(userId);
    const [staff, availableUsers] = await Promise.all([
      prisma.warehouseStaff.findMany({
        where: { warehouseId: ctx.warehouse.id },
        orderBy: { createdAt: 'desc' },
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
        },
      }),
      prisma.user.findMany({
        where: {
          userRoles: {
            some: { role: { code: { in: ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'] } } },
          },
        },
        select: {
          id: true,
          email: true,
          phone: true,
          profile: { select: { fullName: true } },
        },
      }),
    ]);

    return {
      warehouse: ctx.warehouse,
      staff: staff.map((s) => ({
        id: s.id,
        staffRole: s.staffRole,
        isActive: s.isActive,
        userId: s.user.id,
        fullName: s.user.profile?.fullName ?? 'Staff Member',
        email: s.user.email,
        phone: s.user.phone,
        createdAt: s.createdAt.toISOString(),
      })),
      availableUsers: availableUsers.map((u) => ({
        id: u.id,
        fullName: u.profile?.fullName ?? u.phone,
        phone: u.phone,
      })),
    };
  }

  static async assignStaff(
    actorUserId: string,
    input: { userId?: string; identifier?: string; staffRole: WarehouseStaffRole }
  ) {
    const ctx = await this.resolveStaffContext(actorUserId);
    let targetUserId = input.userId;
    if (!targetUserId && input.identifier) {
      const found = await prisma.user.findFirst({
        where: {
          OR: [{ phone: input.identifier }, { email: input.identifier.toLowerCase() }],
        },
      });
      targetUserId = found?.id;
    }
    if (!targetUserId) {
      throw new NotFoundError('Warehouse staff user account not found');
    }

    return prisma.warehouseStaff.upsert({
      where: { warehouseId_userId: { warehouseId: ctx.warehouse.id, userId: targetUserId } },
      update: { staffRole: input.staffRole, isActive: true },
      create: { warehouseId: ctx.warehouse.id, userId: targetUserId, staffRole: input.staffRole },
    });
  }

  static async listWarehouseInventory(userId: string) {
    const ctx = await this.resolveStaffContext(userId);
    const [inventory, variants, sellers, locations] = await Promise.all([
      prisma.warehouseInventory.findMany({
        where: { warehouseId: ctx.warehouse.id },
        include: {
          variant: {
            include: { product: { select: { id: true, name: true, slug: true } } },
          },
          seller: { select: { id: true, storeName: true, sellerCode: true } },
        },
        orderBy: [{ availableQuantity: 'asc' }, { updatedAt: 'desc' }],
      }),
      prisma.productVariant.findMany({
        where: { isActive: true },
        orderBy: { sku: 'asc' },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sellerId: true,
              seller: { select: { id: true, storeName: true } },
            },
          },
        },
      }),
      prisma.seller.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, storeName: true, sellerCode: true },
      }),
      prisma.warehouseLocation.findMany({
        where: { warehouseId: ctx.warehouse.id, isActive: true },
        orderBy: { binCode: 'asc' },
      }),
    ]);

    return {
      warehouse: ctx.warehouse,
      inventory: inventory.map((row) => ({
        id: row.id,
        variantId: row.variantId,
        sellerId: row.sellerId,
        sku: row.variant.sku,
        productName: row.variant.product.name,
        variantTitle: row.variant.title,
        sellerName: row.seller.storeName,
        binCode: row.binCode,
        totalQuantity: row.totalQuantity,
        availableQuantity: row.availableQuantity,
        reservedQuantity: row.reservedQuantity,
        damagedQuantity: row.damagedQuantity,
        expiredQuantity: row.expiredQuantity,
        reorderLevel: row.reorderLevel,
        isLowStock: row.availableQuantity <= row.reorderLevel,
        updatedAt: row.updatedAt.toISOString(),
      })),
      catalogOptions: variants.map((v) => ({
        variantId: v.id,
        sku: v.sku,
        label: `${v.product.name} — ${v.title} (${v.sku})`,
        sellerId: v.product.sellerId,
        sellerName: v.product.seller.storeName,
      })),
      sellers,
      locations,
    };
  }

  static async recordInward(
    userId: string,
    input: {
      variantId: string;
      sellerId: string;
      batchNumber: string;
      mfgDate?: string;
      expiryDate?: string;
      quantity: number;
      unitCost?: number;
      binCode?: string;
      notes?: string;
    }
  ) {
    const ctx = await this.resolveStaffContext(userId);
    const whId = ctx.warehouse.id;

    const result = await prisma.$transaction(async (tx) => {
      const location = input.binCode
        ? await tx.warehouseLocation.findUnique({
            where: { warehouseId_binCode: { warehouseId: whId, binCode: input.binCode.toUpperCase() } },
          })
        : null;

      await tx.stockBatch.upsert({
        where: {
          warehouseId_variantId_batchNumber: {
            warehouseId: whId,
            variantId: input.variantId,
            batchNumber: input.batchNumber,
          },
        },
        update: {
          quantityReceived: { increment: input.quantity },
          quantityRemaining: { increment: input.quantity },
        },
        create: {
          warehouseId: whId,
          variantId: input.variantId,
          sellerId: input.sellerId,
          batchNumber: input.batchNumber,
          mfgDate: input.mfgDate ? new Date(input.mfgDate) : null,
          expiryDate: input.expiryDate ? new Date(input.expiryDate) : null,
          quantityReceived: input.quantity,
          quantityRemaining: input.quantity,
          unitCost: input.unitCost ?? null,
        },
      });

      await tx.sellerWarehouse.upsert({
        where: { sellerId_warehouseId: { sellerId: input.sellerId, warehouseId: whId } },
        update: { isActive: true },
        create: { sellerId: input.sellerId, warehouseId: whId, isActive: true },
      });

      const currentInv = await tx.warehouseInventory.findUnique({
        where: {
          warehouseId_variantId_sellerId: {
            warehouseId: whId,
            variantId: input.variantId,
            sellerId: input.sellerId,
          },
        },
      });

      const beforeAvailable = currentInv?.availableQuantity ?? 0;
      const afterAvailable = beforeAvailable + input.quantity;

      const updatedInv = await tx.warehouseInventory.upsert({
        where: {
          warehouseId_variantId_sellerId: {
            warehouseId: whId,
            variantId: input.variantId,
            sellerId: input.sellerId,
          },
        },
        update: {
          totalQuantity: { increment: input.quantity },
          availableQuantity: { increment: input.quantity },
          ...(input.binCode ? { binCode: input.binCode.toUpperCase() } : {}),
          ...(location ? { locationId: location.id } : {}),
        },
        create: {
          warehouseId: whId,
          variantId: input.variantId,
          sellerId: input.sellerId,
          binCode: input.binCode ? input.binCode.toUpperCase() : null,
          locationId: location?.id ?? null,
          totalQuantity: input.quantity,
          availableQuantity: input.quantity,
        },
      });

      await tx.inventoryMovement.create({
        data: {
          warehouseId: whId,
          variantId: input.variantId,
          sellerId: input.sellerId,
          movementType: InventoryMovementType.INWARD,
          quantityDelta: input.quantity,
          beforeAvailable,
          afterAvailable,
          referenceType: 'STOCK_BATCH',
          referenceId: input.batchNumber,
          notes: input.notes ?? `Inward GRN batch ${input.batchNumber}`,
          actorId: userId,
        },
      });

      return updatedInv;
    });

    RealtimeBus.publish(`warehouse:${whId}`, 'INVENTORY_UPDATED', {
      warehouseId: whId,
      variantId: input.variantId,
      sellerId: input.sellerId,
      availableQuantity: result.availableQuantity,
      reason: 'STOCK_INWARD',
    });

    return result;
  }

  static async recordOutward(
    userId: string,
    input: {
      variantId: string;
      sellerId: string;
      quantity: number;
      referenceId?: string;
      notes: string;
    }
  ) {
    const ctx = await this.resolveStaffContext(userId);
    const whId = ctx.warehouse.id;

    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{ id: string; available_quantity: number; total_quantity: number }>
      >(Prisma.sql`
        SELECT id, available_quantity, total_quantity
        FROM warehouse_inventory
        WHERE warehouse_id = ${whId}::uuid
          AND variant_id = ${input.variantId}::uuid
          AND seller_id = ${input.sellerId}::uuid
        FOR UPDATE
      `);

      const current = locked[0];
      if (!current) {
        throw new NotFoundError('Inventory record not found for SKU in this dark store');
      }
      if (current.available_quantity < input.quantity) {
        throw new BusinessRuleError(
          `Insufficient available stock (${current.available_quantity}) for outward dispatch of ${input.quantity} units`
        );
      }

      const beforeAvailable = current.available_quantity;
      const afterAvailable = beforeAvailable - input.quantity;

      const updatedInv = await tx.warehouseInventory.update({
        where: { id: current.id },
        data: {
          availableQuantity: { decrement: input.quantity },
          totalQuantity: { decrement: input.quantity },
        },
      });

      // FEFO batch deduction if active batches exist
      let remainingToDeduct = input.quantity;
      const batches = await tx.stockBatch.findMany({
        where: {
          warehouseId: whId,
          variantId: input.variantId,
          sellerId: input.sellerId,
          quantityRemaining: { gt: 0 },
          isExpiredWriteOff: false,
        },
        orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
      });

      for (const batch of batches) {
        if (remainingToDeduct <= 0) break;
        const deduct = Math.min(batch.quantityRemaining, remainingToDeduct);
        await tx.stockBatch.update({
          where: { id: batch.id },
          data: { quantityRemaining: { decrement: deduct } },
        });
        remainingToDeduct -= deduct;
      }

      await tx.inventoryMovement.create({
        data: {
          warehouseId: whId,
          variantId: input.variantId,
          sellerId: input.sellerId,
          movementType: InventoryMovementType.OUTWARD,
          quantityDelta: -input.quantity,
          beforeAvailable,
          afterAvailable,
          referenceType: 'OUTWARD_DISPATCH',
          referenceId: input.referenceId ?? null,
          notes: input.notes,
          actorId: userId,
        },
      });

      return updatedInv;
    });

    RealtimeBus.publish(`warehouse:${whId}`, 'INVENTORY_UPDATED', {
      warehouseId: whId,
      variantId: input.variantId,
      sellerId: input.sellerId,
      availableQuantity: result.availableQuantity,
      reason: 'STOCK_OUTWARD',
    });

    return result;
  }

  static async adjustStock(
    userId: string,
    input: {
      variantId: string;
      sellerId: string;
      adjustmentType: StockAdjustmentType;
      quantityDelta: number;
      reason: string;
    }
  ) {
    const ctx = await this.resolveStaffContext(userId);
    const whId = ctx.warehouse.id;

    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{
          id: string;
          available_quantity: number;
          total_quantity: number;
          damaged_quantity: number;
        }>
      >(Prisma.sql`
        SELECT id, available_quantity, total_quantity, damaged_quantity
        FROM warehouse_inventory
        WHERE warehouse_id = ${whId}::uuid
          AND variant_id = ${input.variantId}::uuid
          AND seller_id = ${input.sellerId}::uuid
        FOR UPDATE
      `);

      const current = locked[0];
      if (!current) {
        throw new NotFoundError('Inventory record not found in this dark store');
      }

      const beforeAvailable = current.available_quantity;
      let nextAvailable = beforeAvailable;
      let nextTotal = current.total_quantity;
      let nextDamaged = current.damaged_quantity;
      let movementType: InventoryMovementType = InventoryMovementType.ADJUSTMENT;

      if (input.adjustmentType === StockAdjustmentType.DAMAGED) {
        const damagedUnits = Math.abs(input.quantityDelta);
        if (beforeAvailable < damagedUnits) {
          throw new BusinessRuleError(
            `Cannot mark ${damagedUnits} units damaged; only ${beforeAvailable} available`
          );
        }
        nextAvailable -= damagedUnits;
        nextDamaged += damagedUnits;
        movementType = InventoryMovementType.DAMAGED;
      } else {
        nextAvailable += input.quantityDelta;
        nextTotal += input.quantityDelta;
        if (nextAvailable < 0 || nextTotal < 0) {
          throw new BusinessRuleError(
            `Stock adjustment blocked: resulting available stock (${nextAvailable}) cannot be negative`
          );
        }
      }

      const updatedInv = await tx.warehouseInventory.update({
        where: { id: current.id },
        data: {
          availableQuantity: nextAvailable,
          totalQuantity: nextTotal,
          damagedQuantity: nextDamaged,
        },
      });

      const adjustment = await tx.stockAdjustment.create({
        data: {
          warehouseId: whId,
          variantId: input.variantId,
          sellerId: input.sellerId,
          adjustmentType: input.adjustmentType,
          quantityDelta: input.quantityDelta,
          reason: input.reason,
          approvedBy: userId,
        },
      });

      await tx.inventoryMovement.create({
        data: {
          warehouseId: whId,
          variantId: input.variantId,
          sellerId: input.sellerId,
          movementType,
          quantityDelta: nextAvailable - beforeAvailable,
          beforeAvailable,
          afterAvailable: nextAvailable,
          referenceType: 'STOCK_ADJUSTMENT',
          referenceId: adjustment.id,
          notes: `${input.adjustmentType}: ${input.reason}`,
          actorId: userId,
        },
      });

      return { updatedInv, adjustment };
    });

    await AuditService.log({
      actorId: userId,
      actorRole: ctx.staffRole,
      action: 'WAREHOUSE_STOCK_ADJUSTED',
      resourceType: 'stock_adjustment',
      resourceId: result.adjustment.id,
      afterState: {
        warehouseId: whId,
        variantId: input.variantId,
        adjustmentType: input.adjustmentType,
        quantityDelta: input.quantityDelta,
      },
    });

    RealtimeBus.publish(`warehouse:${whId}`, 'INVENTORY_UPDATED', {
      warehouseId: whId,
      variantId: input.variantId,
      sellerId: input.sellerId,
      availableQuantity: result.updatedInv.availableQuantity,
      reason: `ADJUSTMENT_${input.adjustmentType}`,
    });

    return result;
  }

  static async listBatches(userId: string) {
    const ctx = await this.resolveStaffContext(userId);
    const now = Date.now();
    const batches = await prisma.stockBatch.findMany({
      where: { warehouseId: ctx.warehouse.id },
      orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
      include: {
        variant: { include: { product: { select: { name: true } } } },
        seller: { select: { storeName: true } },
      },
    });

    return {
      warehouse: ctx.warehouse,
      batches: batches.map((b) => {
        const expMs = b.expiryDate?.getTime();
        const daysLeft = expMs !== undefined ? Math.ceil((expMs - now) / 86400000) : null;
        return {
          id: b.id,
          batchNumber: b.batchNumber,
          sku: b.variant.sku,
          productName: b.variant.product.name,
          sellerName: b.seller.storeName,
          mfgDate: b.mfgDate?.toISOString().slice(0, 10) ?? null,
          expiryDate: b.expiryDate?.toISOString().slice(0, 10) ?? null,
          daysLeft,
          quantityReceived: b.quantityReceived,
          quantityRemaining: b.quantityRemaining,
          isExpiredWriteOff: b.isExpiredWriteOff,
        };
      }),
    };
  }

  static async writeOffExpiredBatch(userId: string, batchId: string, reason: string) {
    const ctx = await this.resolveStaffContext(userId);

    return prisma.$transaction(async (tx) => {
      const batch = await tx.stockBatch.findUnique({ where: { id: batchId } });
      if (!batch || batch.warehouseId !== ctx.warehouse.id) {
        throw new NotFoundError('Stock batch not found in this dark store');
      }
      if (batch.isExpiredWriteOff) {
        throw new BusinessRuleError('Expired batch has already been written off');
      }

      const writeOffQty = batch.quantityRemaining;
      const updatedBatch = await tx.stockBatch.update({
        where: { id: batchId },
        data: { isExpiredWriteOff: true, quantityRemaining: 0 },
      });

      const inv = await tx.warehouseInventory.findUnique({
        where: {
          warehouseId_variantId_sellerId: {
            warehouseId: batch.warehouseId,
            variantId: batch.variantId,
            sellerId: batch.sellerId,
          },
        },
      });

      if (inv && writeOffQty > 0) {
        const deductFromAvailable = Math.min(inv.availableQuantity, writeOffQty);
        await tx.warehouseInventory.update({
          where: { id: inv.id },
          data: {
            availableQuantity: { decrement: deductFromAvailable },
            expiredQuantity: { increment: writeOffQty },
          },
        });

        await tx.inventoryMovement.create({
          data: {
            warehouseId: batch.warehouseId,
            variantId: batch.variantId,
            sellerId: batch.sellerId,
            movementType: InventoryMovementType.EXPIRED_WRITE_OFF,
            quantityDelta: -deductFromAvailable,
            beforeAvailable: inv.availableQuantity,
            afterAvailable: inv.availableQuantity - deductFromAvailable,
            referenceType: 'STOCK_BATCH',
            referenceId: batch.batchNumber,
            notes: reason,
            actorId: userId,
          },
        });
      }

      return updatedBatch;
    });
  }

  static async listTransfers(userId: string) {
    const ctx = await this.resolveStaffContext(userId);
    const [transfers, otherWarehouses] = await Promise.all([
      prisma.stockTransfer.findMany({
        where: {
          OR: [{ fromWarehouseId: ctx.warehouse.id }, { toWarehouseId: ctx.warehouse.id }],
        },
        orderBy: { createdAt: 'desc' },
        include: {
          fromWarehouse: { select: { id: true, code: true, name: true } },
          toWarehouse: { select: { id: true, code: true, name: true } },
          items: {
            include: {
              variant: { include: { product: { select: { name: true } } } },
            },
          },
        },
      }),
      prisma.warehouse.findMany({
        where: { id: { not: ctx.warehouse.id }, status: 'ACTIVE' },
        select: { id: true, code: true, name: true, city: true },
      }),
    ]);

    return {
      warehouse: ctx.warehouse,
      otherWarehouses,
      transfers: transfers.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
        dispatchedAt: t.dispatchedAt?.toISOString() ?? null,
        receivedAt: t.receivedAt?.toISOString() ?? null,
      })),
    };
  }

  static async createTransfer(
    userId: string,
    input: { toWarehouseId: string; variantId: string; sellerId: string; quantity: number; notes?: string }
  ) {
    const ctx = await this.resolveStaffContext(userId);
    if (ctx.warehouse.id === input.toWarehouseId) {
      throw new BusinessRuleError('Source and destination warehouses must be different');
    }

    const sourceInv = await prisma.warehouseInventory.findUnique({
      where: {
        warehouseId_variantId_sellerId: {
          warehouseId: ctx.warehouse.id,
          variantId: input.variantId,
          sellerId: input.sellerId,
        },
      },
    });
    if (!sourceInv || sourceInv.availableQuantity < input.quantity) {
      throw new BusinessRuleError(
        `Insufficient available stock (${sourceInv?.availableQuantity ?? 0}) for transfer`
      );
    }

    const transferNumber = `TRF-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

    return prisma.stockTransfer.create({
      data: {
        transferNumber,
        fromWarehouseId: ctx.warehouse.id,
        toWarehouseId: input.toWarehouseId,
        status: StockTransferStatus.DRAFT,
        notes: input.notes ?? null,
        requestedBy: userId,
        items: {
          create: {
            variantId: input.variantId,
            sellerId: input.sellerId,
            quantity: input.quantity,
          },
        },
      },
      include: { items: true },
    });
  }

  static async transitionTransfer(
    userId: string,
    transferId: string,
    action: 'DISPATCH' | 'RECEIVE' | 'CANCEL'
  ) {
    const ctx = await this.resolveStaffContext(userId);

    return prisma.$transaction(async (tx) => {
      const trf = await tx.stockTransfer.findUnique({
        where: { id: transferId },
        include: { items: true },
      });
      if (!trf) {
        throw new NotFoundError('Stock transfer not found');
      }

      if (action === 'CANCEL') {
        if (trf.status !== StockTransferStatus.DRAFT) {
          throw new BusinessRuleError('Only DRAFT stock transfers can be cancelled');
        }
        return tx.stockTransfer.update({
          where: { id: transferId },
          data: { status: StockTransferStatus.CANCELLED },
        });
      }

      if (action === 'DISPATCH') {
        if (trf.status !== StockTransferStatus.DRAFT) {
          throw new BusinessRuleError('Only DRAFT transfers can be dispatched');
        }
        if (trf.fromWarehouseId !== ctx.warehouse.id && !ctx.isAdmin) {
          throw new ForbiddenError('Only source warehouse can dispatch transfer');
        }

        for (const item of trf.items) {
          const locked = await tx.$queryRaw<
            Array<{ id: string; available_quantity: number }>
          >(Prisma.sql`
            SELECT id, available_quantity
            FROM warehouse_inventory
            WHERE warehouse_id = ${trf.fromWarehouseId}::uuid
              AND variant_id = ${item.variantId}::uuid
              AND seller_id = ${item.sellerId}::uuid
            FOR UPDATE
          `);
          const inv = locked[0];
          if (!inv || inv.available_quantity < item.quantity) {
            throw new BusinessRuleError('Insufficient stock at source warehouse during dispatch');
          }
          await tx.warehouseInventory.update({
            where: { id: inv.id },
            data: {
              availableQuantity: { decrement: item.quantity },
              totalQuantity: { decrement: item.quantity },
            },
          });
          await tx.inventoryMovement.create({
            data: {
              warehouseId: trf.fromWarehouseId,
              variantId: item.variantId,
              sellerId: item.sellerId,
              movementType: InventoryMovementType.TRANSFER_OUT,
              quantityDelta: -item.quantity,
              beforeAvailable: inv.available_quantity,
              afterAvailable: inv.available_quantity - item.quantity,
              referenceType: 'STOCK_TRANSFER',
              referenceId: trf.transferNumber,
              notes: `Dispatched transfer ${trf.transferNumber}`,
              actorId: userId,
            },
          });
        }

        return tx.stockTransfer.update({
          where: { id: transferId },
          data: { status: StockTransferStatus.DISPATCHED, dispatchedAt: new Date() },
        });
      }

      // RECEIVE
      if (trf.status !== StockTransferStatus.DISPATCHED) {
        throw new BusinessRuleError('Transfer must be DISPATCHED before receiving');
      }
      if (trf.toWarehouseId !== ctx.warehouse.id && !ctx.isAdmin) {
        throw new ForbiddenError('Only destination warehouse can receive transfer');
      }

      for (const item of trf.items) {
        await tx.sellerWarehouse.upsert({
          where: { sellerId_warehouseId: { sellerId: item.sellerId, warehouseId: trf.toWarehouseId } },
          update: { isActive: true },
          create: { sellerId: item.sellerId, warehouseId: trf.toWarehouseId, isActive: true },
        });

        const existing = await tx.warehouseInventory.findUnique({
          where: {
            warehouseId_variantId_sellerId: {
              warehouseId: trf.toWarehouseId,
              variantId: item.variantId,
              sellerId: item.sellerId,
            },
          },
        });
        const beforeAvailable = existing?.availableQuantity ?? 0;

        await tx.warehouseInventory.upsert({
          where: {
            warehouseId_variantId_sellerId: {
              warehouseId: trf.toWarehouseId,
              variantId: item.variantId,
              sellerId: item.sellerId,
            },
          },
          update: {
            availableQuantity: { increment: item.quantity },
            totalQuantity: { increment: item.quantity },
          },
          create: {
            warehouseId: trf.toWarehouseId,
            variantId: item.variantId,
            sellerId: item.sellerId,
            availableQuantity: item.quantity,
            totalQuantity: item.quantity,
          },
        });

        await tx.inventoryMovement.create({
          data: {
            warehouseId: trf.toWarehouseId,
            variantId: item.variantId,
            sellerId: item.sellerId,
            movementType: InventoryMovementType.TRANSFER_IN,
            quantityDelta: item.quantity,
            beforeAvailable,
            afterAvailable: beforeAvailable + item.quantity,
            referenceType: 'STOCK_TRANSFER',
            referenceId: trf.transferNumber,
            notes: `Received transfer ${trf.transferNumber}`,
            actorId: userId,
          },
        });
      }

      return tx.stockTransfer.update({
        where: { id: transferId },
        data: { status: StockTransferStatus.RECEIVED, receivedAt: new Date() },
      });
    });
  }

  static async listMovements(userId: string) {
    const ctx = await this.resolveStaffContext(userId);
    const movements = await prisma.inventoryMovement.findMany({
      where: { warehouseId: ctx.warehouse.id },
      orderBy: { createdAt: 'desc' },
      take: 150,
      include: {
        variant: { include: { product: { select: { name: true } } } },
        seller: { select: { storeName: true } },
      },
    });
    return {
      warehouse: ctx.warehouse,
      movements: movements.map((m) => ({
        ...m,
        sku: m.variant.sku,
        productName: m.variant.product.name,
        sellerName: m.seller.storeName,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  static async listFulfillmentOrders(userId: string, statusFilter?: OrderStatus[]) {
    const ctx = await this.resolveStaffContext(userId);
    const orders = await prisma.fulfillmentOrder.findMany({
      where: {
        warehouseId: ctx.warehouse.id,
        ...(statusFilter ? { status: { in: statusFilter } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        parentOrder: {
          select: {
            orderNumber: true,
            paymentMethod: true,
            address: { select: { recipientName: true, pincode: true, line1: true, city: true } },
          },
        },
        seller: { select: { storeName: true } },
        items: true,
      },
    });

    return {
      warehouse: ctx.warehouse,
      orders: orders.map((o) => ({
        id: o.id,
        childOrderNumber: o.childOrderNumber,
        parentOrderNumber: o.parentOrder.orderNumber,
        status: o.status,
        sellerName: o.seller.storeName,
        totalAmount: Number(o.totalAmount),
        itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
        recipientName: o.parentOrder.address?.recipientName ?? 'Customer',
        pincode: o.parentOrder.address?.pincode ?? '—',
        createdAt: o.createdAt.toISOString(),
      })),
    };
  }

  static async getFulfillmentOrderDetail(userId: string, fulfillmentOrderId: string) {
    const ctx = await this.resolveStaffContext(userId);
    const fo = await prisma.fulfillmentOrder.findUnique({
      where: { id: fulfillmentOrderId },
      include: {
        parentOrder: {
          include: {
            address: true,
            statusHistory: { orderBy: { createdAt: 'desc' } },
          },
        },
        seller: { select: { storeName: true, sellerCode: true } },
        items: {
          include: {
            variant: {
              include: {
                inventories: {
                  where: { warehouseId: ctx.warehouse.id },
                  select: { binCode: true, availableQuantity: true },
                },
              },
            },
          },
        },
      },
    });
    if (!fo || (fo.warehouseId !== ctx.warehouse.id && !ctx.isAdmin)) {
      throw new NotFoundError('Fulfillment order not found in this dark store');
    }

    return {
      warehouse: ctx.warehouse,
      order: {
        id: fo.id,
        childOrderNumber: fo.childOrderNumber,
        parentOrderNumber: fo.parentOrder.orderNumber,
        status: fo.status,
        sellerName: fo.seller.storeName,
        totalAmount: Number(fo.totalAmount),
        address: fo.parentOrder.address,
        createdAt: fo.createdAt.toISOString(),
        items: fo.items.map((i) => ({
          id: i.id,
          sku: i.sku,
          barcode: i.variant.barcode,
          productName: i.productName,
          variantTitle: i.variantTitle,
          quantity: i.quantity,
          binCode: i.variant.inventories[0]?.binCode ?? 'A1-01',
          lineTotal: Number(i.lineTotal),
        })),
      },
    };
  }

  static async transitionFulfillmentOrder(
    userId: string,
    fulfillmentOrderId: string,
    action: 'START_PICKING' | 'COMPLETE_PICKING' | 'MARK_PACKED' | 'READY_FOR_PICKUP',
    notes?: string
  ) {
    const ctx = await this.resolveStaffContext(userId);

    const updated = await prisma.$transaction(async (tx) => {
      const fo = await tx.fulfillmentOrder.findUnique({
        where: { id: fulfillmentOrderId },
        include: { parentOrder: true },
      });
      if (!fo || (fo.warehouseId !== ctx.warehouse.id && !ctx.isAdmin)) {
        throw new NotFoundError('Fulfillment order not found in this dark store');
      }

      let nextStatus: OrderStatus;
      if (action === 'START_PICKING') {
        if (!['PLACED', 'CONFIRMED', 'PROCESSING'].includes(fo.status)) {
          throw new BusinessRuleError(`Cannot start picking from status ${fo.status}`);
        }
        nextStatus = OrderStatus.PICKING;
      } else if (action === 'COMPLETE_PICKING' || action === 'MARK_PACKED') {
        if (!['PICKING', 'PROCESSING'].includes(fo.status)) {
          throw new BusinessRuleError(`Cannot mark packed from status ${fo.status}`);
        }
        nextStatus = OrderStatus.PACKED;
      } else {
        if (fo.status !== OrderStatus.PACKED) {
          throw new BusinessRuleError(`Order must be PACKED before READY_FOR_PICKUP`);
        }
        nextStatus = OrderStatus.READY_FOR_PICKUP;
      }

      const nextFo = await tx.fulfillmentOrder.update({
        where: { id: fulfillmentOrderId },
        data: { status: nextStatus },
      });

      await tx.order.update({
        where: { id: fo.parentOrderId },
        data: { status: nextStatus },
      });

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: fo.parentOrderId,
          fulfillmentOrderId: fo.id,
          fromStatus: fo.status,
          toStatus: nextStatus,
          actorId: userId,
          actorRole: ctx.staffRole,
          notes: notes ?? `Dark store action: ${action}`,
        },
      });

      return nextFo;
    });

    await AuditService.log({
      actorId: userId,
      actorRole: ctx.staffRole,
      action: `WAREHOUSE_${action}`,
      resourceType: 'fulfillment_order',
      resourceId: fulfillmentOrderId,
      afterState: { status: updated.status },
    });

    RealtimeBus.publish(`order:${updated.parentOrderId}`, 'ORDER_STATUS_UPDATED', {
      orderId: updated.parentOrderId,
      fulfillmentOrderId: updated.id,
      childOrderNumber: updated.childOrderNumber,
      status: updated.status,
    });
    RealtimeBus.publish(`warehouse:${updated.warehouseId}`, 'ORDER_STATUS_UPDATED', {
      orderId: updated.parentOrderId,
      fulfillmentOrderId: updated.id,
      childOrderNumber: updated.childOrderNumber,
      status: updated.status,
    });
    RealtimeBus.publish('admin:feed', 'ORDER_STATUS_UPDATED', {
      orderId: updated.parentOrderId,
      fulfillmentOrderId: updated.id,
      status: updated.status,
    });

    return updated;
  }
}
