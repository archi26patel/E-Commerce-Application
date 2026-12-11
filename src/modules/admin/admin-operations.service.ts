import { OrderStatus, WarehouseStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, ConflictError, NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';

export class AdminOperationsService {
  static async listWarehouses() {
    const warehouses = await prisma.warehouse.findMany({
      orderBy: { code: 'asc' },
      include: {
        _count: {
          select: {
            sellers: true,
            inventories: true,
            fulfillmentOrders: true,
          },
        },
        inventories: {
          select: { availableQuantity: true, reservedQuantity: true, reorderLevel: true },
        },
      },
    });

    return warehouses.map((w) => {
      const totalAvailable = w.inventories.reduce((acc, row) => acc + row.availableQuantity, 0);
      const totalReserved = w.inventories.reduce((acc, row) => acc + row.reservedQuantity, 0);
      const lowStockSkus = w.inventories.filter(
        (row) => row.availableQuantity <= row.reorderLevel
      ).length;

      return {
        id: w.id,
        code: w.code,
        name: w.name,
        addressLine: w.addressLine,
        city: w.city,
        state: w.state,
        stateCode: w.stateCode,
        pincode: w.pincode,
        latitude: Number(w.latitude),
        longitude: Number(w.longitude),
        serviceableRadiusKm: Number(w.serviceableRadiusKm),
        operatingOpenTime: w.operatingOpenTime,
        operatingCloseTime: w.operatingCloseTime,
        status: w.status,
        sellerCount: w._count.sellers,
        skuCount: w._count.inventories,
        orderCount: w._count.fulfillmentOrders,
        totalAvailable,
        totalReserved,
        lowStockSkus,
      };
    });
  }

  static async createWarehouse(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: {
      code: string;
      name: string;
      addressLine: string;
      city: string;
      state: string;
      stateCode: string;
      pincode: string;
      latitude: number;
      longitude: number;
      serviceableRadiusKm: number;
      operatingOpenTime: string;
      operatingCloseTime: string;
      status: WarehouseStatus;
    }
  ) {
    const existing = await prisma.warehouse.findUnique({ where: { code: input.code } });
    if (existing) {
      throw new ConflictError(`Warehouse code "${input.code}" already exists`);
    }

    const created = await prisma.warehouse.create({ data: input });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'WAREHOUSE_CREATED',
      resourceType: 'warehouse',
      resourceId: created.id,
      afterState: { code: created.code, name: created.name, city: created.city },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return {
      ...created,
      latitude: Number(created.latitude),
      longitude: Number(created.longitude),
      serviceableRadiusKm: Number(created.serviceableRadiusKm),
    };
  }

  static async getWarehouseDetail(warehouseId: string) {
    const wh = await prisma.warehouse.findUnique({
      where: { id: warehouseId },
      include: {
        sellers: {
          include: {
            seller: {
              select: { id: true, sellerCode: true, storeName: true, status: true },
            },
          },
        },
        inventories: {
          include: {
            variant: {
              include: { product: { select: { id: true, name: true, slug: true } } },
            },
            seller: { select: { id: true, storeName: true, sellerCode: true } },
          },
          orderBy: { availableQuantity: 'asc' },
        },
        fulfillmentOrders: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            childOrderNumber: true,
            status: true,
            totalAmount: true,
            createdAt: true,
          },
        },
      },
    });
    if (!wh) {
      throw new NotFoundError('Warehouse not found');
    }
    return {
      ...wh,
      latitude: Number(wh.latitude),
      longitude: Number(wh.longitude),
      serviceableRadiusKm: Number(wh.serviceableRadiusKm),
      inventories: wh.inventories.map((inv) => ({
        ...inv,
        variant: {
          ...inv.variant,
          mrp: Number(inv.variant.mrp),
          sellingPrice: Number(inv.variant.sellingPrice),
          unitValue: Number(inv.variant.unitValue),
        },
      })),
      fulfillmentOrders: wh.fulfillmentOrders.map((o) => ({
        ...o,
        totalAmount: Number(o.totalAmount),
        createdAt: o.createdAt.toISOString(),
      })),
    };
  }

  static async updateWarehouse(
    warehouseId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: Partial<{
      name: string;
      addressLine: string;
      city: string;
      state: string;
      stateCode: string;
      pincode: string;
      latitude: number;
      longitude: number;
      serviceableRadiusKm: number;
      operatingOpenTime: string;
      operatingCloseTime: string;
      status: WarehouseStatus;
    }>
  ) {
    const existing = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!existing) {
      throw new NotFoundError('Warehouse not found');
    }

    const updated = await prisma.warehouse.update({
      where: { id: warehouseId },
      data: input,
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'WAREHOUSE_UPDATED',
      resourceType: 'warehouse',
      resourceId: warehouseId,
      beforeState: { status: existing.status, serviceableRadiusKm: Number(existing.serviceableRadiusKm) },
      afterState: { status: updated.status, serviceableRadiusKm: Number(updated.serviceableRadiusKm) },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }

  static async listInventory(filters?: { warehouseId?: string; lowStockOnly?: boolean }) {
    const items = await prisma.warehouseInventory.findMany({
      where: {
        ...(filters?.warehouseId ? { warehouseId: filters.warehouseId } : {}),
      },
      include: {
        warehouse: { select: { id: true, code: true, name: true, city: true } },
        seller: { select: { id: true, sellerCode: true, storeName: true } },
        variant: {
          include: {
            product: { select: { id: true, name: true, slug: true } },
          },
        },
      },
      orderBy: [{ availableQuantity: 'asc' }, { updatedAt: 'desc' }],
    });

    const mapped = items.map((row) => ({
      id: row.id,
      warehouse: row.warehouse,
      seller: row.seller,
      sku: row.variant.sku,
      productName: row.variant.product.name,
      variantTitle: row.variant.title,
      binCode: row.binCode,
      totalQuantity: row.totalQuantity,
      availableQuantity: row.availableQuantity,
      reservedQuantity: row.reservedQuantity,
      damagedQuantity: row.damagedQuantity,
      expiredQuantity: row.expiredQuantity,
      reorderLevel: row.reorderLevel,
      isLowStock: row.availableQuantity <= row.reorderLevel,
      updatedAt: row.updatedAt.toISOString(),
    }));

    return filters?.lowStockOnly ? mapped.filter((r) => r.isLowStock) : mapped;
  }

  static async adjustInventory(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: {
      inventoryId: string;
      availableDelta: number;
      reorderLevel?: number;
      binCode?: string | null;
      reason: string;
    }
  ) {
    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.warehouseInventory.findUnique({ where: { id: input.inventoryId } });
      if (!current) {
        throw new NotFoundError('Inventory record not found');
      }

      const nextAvailable = current.availableQuantity + input.availableDelta;
      const nextTotal = current.totalQuantity + input.availableDelta;

      if (nextAvailable < 0 || nextTotal < 0) {
        throw new BusinessRuleError(
          `Adjustment blocked: resulting stock (${nextAvailable}) cannot be negative`
        );
      }

      const next = await tx.warehouseInventory.update({
        where: { id: input.inventoryId },
        data: {
          availableQuantity: nextAvailable,
          totalQuantity: nextTotal,
          ...(input.reorderLevel !== undefined ? { reorderLevel: input.reorderLevel } : {}),
          ...(input.binCode !== undefined ? { binCode: input.binCode } : {}),
        },
      });

      return { current, next };
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'ADMIN_INVENTORY_ADJUSTED',
      resourceType: 'warehouse_inventory',
      resourceId: input.inventoryId,
      beforeState: {
        availableQuantity: updated.current.availableQuantity,
        totalQuantity: updated.current.totalQuantity,
        reorderLevel: updated.current.reorderLevel,
      },
      afterState: {
        availableQuantity: updated.next.availableQuantity,
        totalQuantity: updated.next.totalQuantity,
        reorderLevel: updated.next.reorderLevel,
        reason: input.reason,
      },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated.next;
  }

  static async listOrders(filters?: { status?: string; paymentStatus?: string; query?: string }) {
    const orders = await prisma.order.findMany({
      where: {
        ...(filters?.status ? { status: filters.status as OrderStatus } : {}),
        ...(filters?.paymentStatus
          ? { paymentStatus: filters.paymentStatus as 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'PARTIAL_REFUND' }
          : {}),
        ...(filters?.query
          ? {
              OR: [
                { orderNumber: { contains: filters.query, mode: 'insensitive' } },
                { user: { phone: { contains: filters.query } } },
                {
                  user: {
                    profile: { fullName: { contains: filters.query, mode: 'insensitive' } },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: { placedAt: 'desc' },
      take: 100,
      include: {
        user: {
          select: { id: true, phone: true, profile: { select: { fullName: true } } },
        },
        address: true,
        fulfillmentOrders: {
          include: {
            warehouse: { select: { code: true, name: true } },
            seller: { select: { storeName: true, sellerCode: true } },
          },
        },
      },
    });

    return orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      totalAmount: Number(o.totalAmount),
      placedAt: o.placedAt.toISOString(),
      customerName: o.user.profile?.fullName ?? o.address?.recipientName ?? 'Customer',
      customerPhone: o.user.phone,
      city: o.address?.city ?? '—',
      pincode: o.address?.pincode ?? '—',
      fulfillmentCount: o.fulfillmentOrders.length,
      fulfillmentOrders: o.fulfillmentOrders.map((fo) => ({
        id: fo.id,
        childOrderNumber: fo.childOrderNumber,
        status: fo.status,
        totalAmount: Number(fo.totalAmount),
        warehouseCode: fo.warehouse.code,
        sellerName: fo.seller.storeName,
      })),
    }));
  }

  static async getOrderDetail(orderId: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, email: true, phone: true, profile: { select: { fullName: true } } } },
        address: true,
        fulfillmentOrders: {
          include: {
            warehouse: { select: { id: true, code: true, name: true, city: true } },
            seller: { select: { id: true, storeName: true, sellerCode: true } },
            items: true,
            commission: true,
          },
        },
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }

    return {
      ...order,
      subtotalAmount: Number(order.subtotalAmount),
      discountAmount: Number(order.discountAmount),
      deliveryFee: Number(order.deliveryFee),
      handlingFee: Number(order.handlingFee),
      taxAmount: Number(order.taxAmount),
      totalAmount: Number(order.totalAmount),
      placedAt: order.placedAt.toISOString(),
      fulfillmentOrders: order.fulfillmentOrders.map((fo) => ({
        ...fo,
        subtotalAmount: Number(fo.subtotalAmount),
        discountAmount: Number(fo.discountAmount),
        taxAmount: Number(fo.taxAmount),
        totalAmount: Number(fo.totalAmount),
        items: fo.items.map((item) => ({
          ...item,
          unitMrp: Number(item.unitMrp),
          unitPrice: Number(item.unitPrice),
          taxableAmount: Number(item.taxableAmount),
          gstRate: Number(item.gstRate),
          cgstAmount: Number(item.cgstAmount),
          sgstAmount: Number(item.sgstAmount),
          igstAmount: Number(item.igstAmount),
          lineTotal: Number(item.lineTotal),
        })),
        commission: fo.commission
          ? {
              ...fo.commission,
              grossAmount: Number(fo.commission.grossAmount),
              commissionRate: Number(fo.commission.commissionRate),
              commissionAmount: Number(fo.commission.commissionAmount),
              gstOnCommission: Number(fo.commission.gstOnCommission),
              netSellerPayable: Number(fo.commission.netSellerPayable),
            }
          : null,
      })),
    };
  }

  static async updateOrderStatus(
    orderId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: { fulfillmentOrderId?: string; toStatus: OrderStatus; notes: string }
  ) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { fulfillmentOrders: true },
    });
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    const beforeStatus = order.status;

    await prisma.$transaction(async (tx) => {
      if (input.fulfillmentOrderId) {
        const fo = await tx.fulfillmentOrder.findUnique({
          where: { id: input.fulfillmentOrderId },
        });
        if (!fo || fo.parentOrderId !== orderId) {
          throw new NotFoundError('Child fulfillment order not found on this parent order');
        }
        await tx.fulfillmentOrder.update({
          where: { id: fo.id },
          data: {
            status: input.toStatus,
            deliveredAt: input.toStatus === OrderStatus.DELIVERED ? new Date() : fo.deliveredAt,
          },
        });
      } else {
        await tx.fulfillmentOrder.updateMany({
          where: { parentOrderId: orderId },
          data: {
            status: input.toStatus,
            deliveredAt: input.toStatus === OrderStatus.DELIVERED ? new Date() : undefined,
          },
        });
      }

      await tx.order.update({
        where: { id: orderId },
        data: { status: input.toStatus },
      });

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: orderId,
          fulfillmentOrderId: input.fulfillmentOrderId ?? null,
          fromStatus: beforeStatus,
          toStatus: input.toStatus,
          actorId: actor.id,
          actorRole: actor.role,
          notes: input.notes,
        },
      });
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'ADMIN_ORDER_STATUS_UPDATED',
      resourceType: 'order',
      resourceId: orderId,
      beforeState: { status: beforeStatus },
      afterState: { status: input.toStatus, notes: input.notes },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return { orderId, status: input.toStatus };
  }

  static async getDeliveryOverview() {
    const [riders, activeDispatches] = await Promise.all([
      prisma.user.findMany({
        where: {
          userRoles: { some: { role: { code: 'DELIVERY_PARTNER' } } },
        },
        select: {
          id: true,
          email: true,
          phone: true,
          status: true,
          isPhoneVerified: true,
          createdAt: true,
          profile: { select: { fullName: true } },
        },
      }),
      prisma.fulfillmentOrder.findMany({
        where: {
          status: {
            in: [
              'PACKED',
              'READY_FOR_PICKUP',
              'ASSIGNED_TO_DELIVERY',
              'PICKED_UP',
              'OUT_FOR_DELIVERY',
              'DELIVERED',
            ],
          },
        },
        orderBy: { updatedAt: 'desc' },
        take: 40,
        include: {
          warehouse: { select: { code: true, name: true, city: true } },
          parentOrder: {
            select: {
              orderNumber: true,
              address: { select: { recipientName: true, pincode: true, city: true } },
            },
          },
        },
      }),
    ]);

    return {
      riders: riders.map((r) => ({
        id: r.id,
        fullName: r.profile?.fullName ?? 'Delivery Partner',
        email: r.email,
        phone: r.phone,
        status: r.status,
        isPhoneVerified: r.isPhoneVerified,
        createdAt: r.createdAt.toISOString(),
      })),
      dispatches: activeDispatches.map((d) => ({
        id: d.id,
        childOrderNumber: d.childOrderNumber,
        parentOrderNumber: d.parentOrder.orderNumber,
        status: d.status,
        warehouseCode: d.warehouse.code,
        warehouseCity: d.warehouse.city,
        recipientName: d.parentOrder.address?.recipientName ?? 'Customer',
        pincode: d.parentOrder.address?.pincode ?? '—',
        totalAmount: Number(d.totalAmount),
        updatedAt: d.updatedAt.toISOString(),
      })),
    };
  }
}
