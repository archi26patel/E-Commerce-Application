// @vitest-environment node
import { afterAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError } from '@/lib/errors';
import { CartService } from '@/modules/cart/cart.service';
import { CheckoutService } from '@/modules/orders/checkout.service';
import { PostOrderService } from '@/modules/orders/post-order.service';
import { OrderLifecycleService } from '@/modules/orders/order-lifecycle.service';

const cookieStore = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
  headers: async () => new Headers(),
}));

describe('Transactional Checkout, Concurrency Reservation & Post-Order Lifecycle Integration', () => {
  const createdOrderIds: string[] = [];

  afterAll(async () => {
    for (const id of createdOrderIds) {
      await prisma.order.deleteMany({ where: { id } });
    }
    await prisma.$disconnect();
  });

  it('enforces order lifecycle transitions, idempotent checkout, GST calc, and atomic cancellation stock release', async () => {
    expect(() =>
      OrderLifecycleService.assertValidTransition('PLACED', 'DELIVERED')
    ).toThrow(BusinessRuleError);

    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });
    const address = await prisma.userAddress.findFirstOrThrow({ where: { userId: customer.id } });
    const wh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } });
    const mangoVariant = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: 'FF-MNG-500' },
    });

    const invBefore = await prisma.warehouseInventory.findFirstOrThrow({
      where: { warehouseId: wh.id, variantId: mangoVariant.id },
    });

    // Clear customer cart cleanly then add 2 units
    const { cartId } = await CartService.resolveOrCreateCart(customer.id);
    await prisma.cartItem.deleteMany({ where: { cartId } });
    await CartService.addItem(customer.id, {
      variantId: mangoVariant.id,
      warehouseId: wh.id,
      quantity: 2,
    });

    const preview = await CheckoutService.previewCheckout(customer.id, address.id);
    expect(preview.splits.length).toBe(1);
    expect(preview.pricing.subtotal).toBeGreaterThan(0);

    const idempotencyKey = `vitest-chk-${Date.now()}`;
    const first = await CheckoutService.placeOrder(customer.id, {
      addressId: address.id,
      paymentMethod: 'COD',
      idempotencyKey,
    });
    createdOrderIds.push(first.order.id);
    expect(first.deduplicated).toBe(false);
    expect(first.order.status).toBe('PLACED');

    // Repeat identical idempotencyKey returns existing order without reserving extra inventory
    const second = await CheckoutService.placeOrder(customer.id, {
      addressId: address.id,
      paymentMethod: 'COD',
      idempotencyKey,
    });
    expect(second.deduplicated).toBe(true);
    expect(second.order.id).toBe(first.order.id);

    const invDuring = await prisma.warehouseInventory.findUniqueOrThrow({
      where: { id: invBefore.id },
    });
    expect(invDuring.availableQuantity).toBe(invBefore.availableQuantity - 2);
    expect(invDuring.reservedQuantity).toBe(invBefore.reservedQuantity + 2);

    // Customer cancels order -> stock automatically released back
    const cancelled = await PostOrderService.cancelOrder(
      customer.id,
      first.order.id,
      'Ordered wrong quantity during test'
    );
    expect(cancelled.status).toBe('CANCELLED');

    const invAfterCancel = await prisma.warehouseInventory.findUniqueOrThrow({
      where: { id: invBefore.id },
    });
    expect(invAfterCancel.availableQuantity).toBe(invBefore.availableQuantity);
    expect(invAfterCancel.reservedQuantity).toBe(invBefore.reservedQuantity);
  });

  it('prevents overselling under concurrent checkout race via SELECT FOR UPDATE locking', async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'superadmin@quickora.in' } });
    const address = await prisma.userAddress.findFirstOrThrow({ where: { userId: customer.id } });
    const wh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } });

    // Create a second user address or second customer cart using same address? Give admin a matching address too!
    let adminAddr = await prisma.userAddress.findFirst({ where: { userId: admin.id } });
    if (!adminAddr) {
      adminAddr = await prisma.userAddress.create({
        data: {
          userId: admin.id,
          recipientName: 'Race Buyer 2',
          phone: '9000000001',
          line1: address.line1,
          city: address.city,
          state: address.state,
          stateCode: address.stateCode,
          pincode: address.pincode,
          latitude: address.latitude,
          longitude: address.longitude,
          isDefault: true,
        },
      });
    }

    const invRow = await prisma.warehouseInventory.findFirstOrThrow({
      where: { warehouseId: wh.id, availableQuantity: { gte: 1 } },
    });
    const origAvail = invRow.availableQuantity;
    const origTotal = invRow.totalQuantity;

    // Temporarily set availableQuantity = 1 so maxOrderQty allows qty=1 in cart for both users
    await prisma.warehouseInventory.update({
      where: { id: invRow.id },
      data: { availableQuantity: 1, totalQuantity: invRow.reservedQuantity + 1 },
    });

    try {
      const c1 = await CartService.resolveOrCreateCart(customer.id);
      const c2 = await CartService.resolveOrCreateCart(admin.id);
      await prisma.cartItem.deleteMany({ where: { cartId: { in: [c1.cartId, c2.cartId] } } });

      await CartService.addItem(customer.id, {
        variantId: invRow.variantId,
        warehouseId: wh.id,
        quantity: 1,
      });
      await CartService.addItem(admin.id, {
        variantId: invRow.variantId,
        warehouseId: wh.id,
        quantity: 1,
      });

      const ts = Date.now();
      const [r1, r2] = await Promise.allSettled([
        CheckoutService.placeOrder(customer.id, {
          addressId: address.id,
          paymentMethod: 'COD',
          idempotencyKey: `race-1-${ts}`,
        }),
        CheckoutService.placeOrder(admin.id, {
          addressId: adminAddr.id,
          paymentMethod: 'COD',
          idempotencyKey: `race-2-${ts}`,
        }),
      ]);

      const successes = [r1, r2].filter((r) => r.status === 'fulfilled');
      const failures = [r1, r2].filter((r) => r.status === 'rejected');

      for (const s of successes) {
        if (s.status === 'fulfilled') createdOrderIds.push(s.value.order.id);
      }

      expect(successes.length).toBe(1);
      expect(failures.length).toBe(1);

      const postInv = await prisma.warehouseInventory.findUniqueOrThrow({
        where: { id: invRow.id },
      });
      expect(postInv.availableQuantity).toBe(0);
    } finally {
      // Clean up temporary reservation and restore original seeded stock cleanly
      await prisma.inventoryReservation.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.cartItem.deleteMany({
        where: { cart: { userId: { in: [customer.id, admin.id] } } },
      });
      await prisma.warehouseInventory.update({
        where: { id: invRow.id },
        data: {
          availableQuantity: origAvail,
          totalQuantity: origTotal,
          reservedQuantity: 0,
        },
      });
    }
  });
});
