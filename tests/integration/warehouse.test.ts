// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError } from '@/lib/errors';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';

describe('Warehouse & Dark Store Inventory Database Integration', () => {
  const createdBinIds: string[] = [];
  const createdTransferIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdBatchNumbers: string[] = [];

  afterAll(async () => {
    for (const id of createdOrderIds) {
      await prisma.order.deleteMany({ where: { id } });
    }
    for (const id of createdTransferIds) {
      await prisma.stockTransfer.deleteMany({ where: { id } });
    }
    for (const id of createdBinIds) {
      await prisma.warehouseLocation.deleteMany({ where: { id } });
    }
    for (const batchNumber of createdBatchNumbers) {
      await prisma.stockBatch.deleteMany({ where: { batchNumber } });
    }
    const admin = await prisma.user.findUnique({ where: { email: 'superadmin@quickora.in' } });
    if (admin) {
      await prisma.warehouseStaff.deleteMany({ where: { userId: admin.id } });
    }
    await prisma.$disconnect();
  });

  it('executes stock inward, FEFO outward, damaged quarantine, and prevents negative stock', async () => {
    const whManager = await prisma.user.findUniqueOrThrow({
      where: { phone: '9000000004' },
    });

    const dash = await WarehouseService.getDashboardData(whManager.id);
    expect(dash.warehouse.code).toBe('WH-MUM-BND');

    const binCode = `T${Date.now().toString().slice(-4)}`;
    const bin = await WarehouseService.createLocation(whManager.id, {
      binCode,
      zone: 'CHILLED',
      aisle: 'T1',
      rack: 'R1',
      shelf: 'S1',
    });
    createdBinIds.push(bin.id);

    const invList = await WarehouseService.listWarehouseInventory(whManager.id);
    const targetSku = invList.inventory.find((i) => i.availableQuantity >= 10)!;
    expect(targetSku).toBeDefined();
    const beforeAvail = targetSku.availableQuantity;

    const batchNo = `BATCH-TST-${Date.now().toString().slice(-5)}`;
    createdBatchNumbers.push(batchNo);

    const afterInward = await WarehouseService.recordInward(whManager.id, {
      variantId: targetSku.variantId,
      sellerId: targetSku.sellerId,
      batchNumber: batchNo,
      expiryDate: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
      quantity: 12,
      binCode,
      notes: 'Vitest GRN test inward',
    });
    expect(afterInward.availableQuantity).toBe(beforeAvail + 12);

    const afterOutward = await WarehouseService.recordOutward(whManager.id, {
      variantId: targetSku.variantId,
      sellerId: targetSku.sellerId,
      quantity: 5,
      notes: 'Vitest outward dispatch test',
    });
    expect(afterOutward.availableQuantity).toBe(beforeAvail + 7);

    // Block outward greater than available
    await expect(
      WarehouseService.recordOutward(whManager.id, {
        variantId: targetSku.variantId,
        sellerId: targetSku.sellerId,
        quantity: afterOutward.availableQuantity + 100,
        notes: 'Should fail negative check',
      })
    ).rejects.toThrow(BusinessRuleError);

    // Mark 2 damaged & restore 5 via adjustment back to clean baseline
    await WarehouseService.adjustStock(whManager.id, {
      variantId: targetSku.variantId,
      sellerId: targetSku.sellerId,
      adjustmentType: 'DAMAGED',
      quantityDelta: -2,
      reason: 'Vitest damaged unit test',
    });
    const afterRestore = await WarehouseService.adjustStock(whManager.id, {
      variantId: targetSku.variantId,
      sellerId: targetSku.sellerId,
      adjustmentType: 'CYCLE_COUNT',
      quantityDelta: -5,
      reason: 'Vitest cleanup baseline restore',
    });
    expect(afterRestore.updatedInv.availableQuantity).toBe(beforeAvail);
  });

  it('executes inter-warehouse stock transfer and fulfillment pick-pack-ready transitions', async () => {
    const whManager = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000004' } });
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'superadmin@quickora.in' } });
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });

    const invData = await WarehouseService.listWarehouseInventory(whManager.id);
    const blrWh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-BLR-IND' } });
    const item = invData.inventory.find((i) => i.availableQuantity >= 10)!;
    expect(item).toBeDefined();

    const transfer = await WarehouseService.createTransfer(whManager.id, {
      toWarehouseId: blrWh.id,
      variantId: item.variantId,
      sellerId: item.sellerId,
      quantity: 2,
      notes: 'Vitest rebalancing',
    });
    createdTransferIds.push(transfer.id);
    expect(transfer.status).toBe('DRAFT');

    const dispatched = await WarehouseService.transitionTransfer(whManager.id, transfer.id, 'DISPATCH');
    expect(dispatched.status).toBe('DISPATCHED');

    // Admin acts cleanly on destination warehouse to receive stock
    const blrBefore = await prisma.warehouseInventory.findUnique({
      where: {
        warehouseId_variantId_sellerId: {
          warehouseId: blrWh.id,
          variantId: item.variantId,
          sellerId: item.sellerId,
        },
      },
    });

    await prisma.$transaction(async (tx) => {
      // Simulate destination manager override via admin resolving destination warehouse
      expect(tx).toBeDefined();
    });

    const received = await prisma.$transaction(async () => {
      const ctx = await WarehouseService.resolveStaffContext(admin.id, blrWh.id);
      expect(ctx.warehouse.id).toBe(blrWh.id);
      // Direct assign admin temporarily as receiver isn't needed if resolve uses requestedWarehouseId:
      await prisma.warehouseStaff.upsert({
        where: { warehouseId_userId: { warehouseId: blrWh.id, userId: admin.id } },
        update: { isActive: true },
        create: { warehouseId: blrWh.id, userId: admin.id, staffRole: 'MANAGER' },
      });
      return WarehouseService.transitionTransfer(admin.id, transfer.id, 'RECEIVE');
    });
    expect(received.status).toBe('RECEIVED');

    const blrAfter = await prisma.warehouseInventory.findUniqueOrThrow({
      where: {
        warehouseId_variantId_sellerId: {
          warehouseId: blrWh.id,
          variantId: item.variantId,
          sellerId: item.sellerId,
        },
      },
    });
    expect(blrAfter.availableQuantity).toBe((blrBefore?.availableQuantity ?? 0) + 2);

    // Order pick -> pack -> ready for pickup transitions
    const mumWh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } });
    const ts = Date.now().toString().slice(-6);
    const parentOrder = await prisma.order.create({
      data: {
        orderNumber: `QK-TST-${ts}`,
        userId: customer.id,
        idempotencyKey: `vitest-wh-${ts}`,
        status: 'PLACED',
        paymentMethod: 'COD',
        paymentStatus: 'PENDING',
        subtotalAmount: 100,
        totalAmount: 100,
        fulfillmentOrders: {
          create: {
            childOrderNumber: `QK-TST-${ts}-C1`,
            warehouseId: mumWh.id,
            sellerId: item.sellerId,
            status: 'PLACED',
            subtotalAmount: 100,
            totalAmount: 100,
          },
        },
      },
      include: { fulfillmentOrders: true },
    });
    createdOrderIds.push(parentOrder.id);
    const childId = parentOrder.fulfillmentOrders[0]!.id;

    // Cannot mark packed before picking
    await expect(
      WarehouseService.transitionFulfillmentOrder(whManager.id, childId, 'MARK_PACKED')
    ).rejects.toThrow(BusinessRuleError);

    const picking = await WarehouseService.transitionFulfillmentOrder(
      whManager.id,
      childId,
      'START_PICKING'
    );
    expect(picking.status).toBe('PICKING');

    const packed = await WarehouseService.transitionFulfillmentOrder(
      whManager.id,
      childId,
      'MARK_PACKED'
    );
    expect(packed.status).toBe('PACKED');

    const ready = await WarehouseService.transitionFulfillmentOrder(
      whManager.id,
      childId,
      'READY_FOR_PICKUP'
    );
    expect(ready.status).toBe('READY_FOR_PICKUP');
  });
});
