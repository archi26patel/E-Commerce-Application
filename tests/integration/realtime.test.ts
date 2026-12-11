// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import { StockAdjustmentType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { RealtimeBus, type RealtimeEnvelope } from '@/lib/realtime/bus';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import type { SessionUser } from '@/types';

describe('Real-Time Pub/Sub Bus & Channel Authorization Integration', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('enforces channel-level ACLs across customer, warehouse, rider, support, and super admin', async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });
    const whManager = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000004' } });
    const riderUser = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000006' } });
    const adminUser = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000001' } });
    const wh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } });
    const partner = await prisma.deliveryPartner.findUniqueOrThrow({
      where: { userId: riderUser.id },
    });
    const order = await prisma.order.findFirstOrThrow({
      where: { userId: customer.id },
    });

    const customerActor: SessionUser = {
      id: customer.id,
      email: customer.email,
      phone: customer.phone,
      fullName: 'Customer Test',
      activeRole: 'CUSTOMER',
      roles: ['CUSTOMER'],
      permissions: [],
    };
    const whActor: SessionUser = {
      id: whManager.id,
      email: whManager.email,
      phone: whManager.phone,
      fullName: 'Warehouse Manager Test',
      activeRole: 'WAREHOUSE_MANAGER',
      roles: ['WAREHOUSE_MANAGER'],
      permissions: [],
    };
    const riderActor: SessionUser = {
      id: riderUser.id,
      email: riderUser.email,
      phone: riderUser.phone,
      fullName: 'Rider Test',
      activeRole: 'DELIVERY_PARTNER',
      roles: ['DELIVERY_PARTNER'],
      permissions: [],
    };
    const adminActor: SessionUser = {
      id: adminUser.id,
      email: adminUser.email,
      phone: adminUser.phone,
      fullName: 'Super Admin Test',
      activeRole: 'SUPER_ADMIN',
      roles: ['SUPER_ADMIN'],
      permissions: [],
    };

    // Allowed subscriptions
    await expect(RealtimeBus.authorizeSubscription(customerActor, `user:${customer.id}`)).resolves.toBeUndefined();
    await expect(RealtimeBus.authorizeSubscription(customerActor, `order:${order.id}`)).resolves.toBeUndefined();
    await expect(RealtimeBus.authorizeSubscription(whActor, `warehouse:${wh.id}`)).resolves.toBeUndefined();
    await expect(RealtimeBus.authorizeSubscription(riderActor, `delivery:${partner.id}`)).resolves.toBeUndefined();
    await expect(RealtimeBus.authorizeSubscription(adminActor, 'admin:feed')).resolves.toBeUndefined();

    // Forbidden & malformed subscriptions
    await expect(
      RealtimeBus.authorizeSubscription(customerActor, 'admin:feed')
    ).rejects.toThrow(ForbiddenError);
    await expect(
      RealtimeBus.authorizeSubscription(customerActor, `user:${whManager.id}`)
    ).rejects.toThrow(ForbiddenError);
    await expect(
      RealtimeBus.authorizeSubscription(customerActor, `warehouse:${wh.id}`)
    ).rejects.toThrow(ForbiddenError);
    await expect(
      RealtimeBus.authorizeSubscription(customerActor, `delivery:${partner.id}`)
    ).rejects.toThrow(ForbiddenError);
    await expect(
      RealtimeBus.authorizeSubscription(whActor, 'admin:feed')
    ).rejects.toThrow(ForbiddenError);
    await expect(
      RealtimeBus.authorizeSubscription(customerActor, 'invalidchannel')
    ).rejects.toThrow(ValidationError);
  });

  it('delivers typed realtime events and emits INVENTORY_UPDATED from WarehouseService', async () => {
    const whManager = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000004' } });
    const wh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } });
    const inv = await prisma.warehouseInventory.findFirstOrThrow({
      where: { warehouseId: wh.id, availableQuantity: { gt: 2 } },
    });

    const received: RealtimeEnvelope[] = [];
    const unsubscribe = RealtimeBus.subscribe(`warehouse:${wh.id}`, (ev) => {
      received.push(ev);
    });

    try {
      await WarehouseService.adjustStock(whManager.id, {
        variantId: inv.variantId,
        sellerId: inv.sellerId,
        adjustmentType: StockAdjustmentType.CORRECTION,
        quantityDelta: 1,
        reason: 'Realtime listener integration test (+1)',
      });
      await WarehouseService.adjustStock(whManager.id, {
        variantId: inv.variantId,
        sellerId: inv.sellerId,
        adjustmentType: StockAdjustmentType.CORRECTION,
        quantityDelta: -1,
        reason: 'Realtime listener integration test (-1 restore)',
      });
    } finally {
      unsubscribe();
    }

    expect(received.length).toBeGreaterThanOrEqual(2);
    expect(received[0]?.type).toBe('INVENTORY_UPDATED');
    expect(received[0]?.payload.warehouseId).toBe(wh.id);

    // Ensure unsubscribe stopped further event delivery
    const countBefore = received.length;
    RealtimeBus.publish(`warehouse:${wh.id}`, 'INVENTORY_UPDATED', { warehouseId: wh.id });
    expect(received.length).toBe(countBefore);
  });
});
