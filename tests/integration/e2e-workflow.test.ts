// @vitest-environment node
import crypto from 'crypto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { OrderStatus, PaymentMethod, PaymentState, PaymentTransactionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { ForbiddenError } from '@/lib/errors';
import { CartService } from '@/modules/cart/cart.service';
import { CheckoutService } from '@/modules/orders/checkout.service';
import { PostOrderService } from '@/modules/orders/post-order.service';
import { PaymentService } from '@/modules/payments/payment.service';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { ROLE_PERMISSION_MAP } from '@/modules/rbac/permissions';
import type { SessionUser } from '@/types';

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

describe('Phase 15 Full Business Workflow & RBAC Security Integration', () => {
  const createdOrderIds: string[] = [];

  afterAll(async () => {
    for (const id of createdOrderIds) {
      await prisma.inventoryReservation.deleteMany({ where: { orderId: id } });
      await prisma.invoice.deleteMany({ where: { orderId: id } });
      await prisma.paymentTransaction.deleteMany({ where: { orderId: id } });
      await prisma.financialLedger.deleteMany({ where: { orderId: id } });
      await prisma.order.deleteMany({ where: { id } });
    }
    await prisma.$disconnect();
  });

  it('executes complete Razorpay checkout -> pick -> pack -> ready -> rider OTP delivery -> GST invoice -> commission & notification flow', async () => {
    const [customer, whManager, rider, wh, mangoVariant] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } }),
      prisma.user.findUniqueOrThrow({ where: { phone: '9000000004' } }),
      prisma.user.findUniqueOrThrow({ where: { phone: '9000000006' } }),
      prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } }),
      prisma.productVariant.findUniqueOrThrow({ where: { sku: 'FF-MNG-500' } }),
    ]);

    const address = await prisma.userAddress.findFirstOrThrow({ where: { userId: customer.id } });
    const invBefore = await prisma.warehouseInventory.findFirstOrThrow({
      where: { warehouseId: wh.id, variantId: mangoVariant.id },
    });

    try {
      // Ensure rider is online & available
      await prisma.deliveryPartner.update({
        where: { userId: rider.id },
        data: { isOnline: true, isAvailable: true, currentLat: 19.0601, currentLng: 72.8300 },
      });

      const cart = await CartService.resolveOrCreateCart(customer.id);
      await prisma.cartItem.deleteMany({ where: { cartId: cart.cartId } });
      await CartService.addItem(customer.id, {
        variantId: mangoVariant.id,
        warehouseId: wh.id,
        quantity: 2,
      });

      // 1. Place Razorpay online order (initially PENDING_PAYMENT + RESERVED stock)
      const { order } = await CheckoutService.placeOrder(customer.id, {
        addressId: address.id,
        paymentMethod: PaymentMethod.RAZORPAY,
        idempotencyKey: `e2e-wf-${Date.now()}`,
        notes: 'Full lifecycle QA verification order',
      });
      createdOrderIds.push(order.id);
      expect(order.status).toBe(OrderStatus.PENDING_PAYMENT);

      const invAfterReserve = await prisma.warehouseInventory.findUniqueOrThrow({
        where: { id: invBefore.id },
      });
      expect(invAfterReserve.availableQuantity).toBe(invBefore.availableQuantity - 2);
      expect(invAfterReserve.reservedQuantity).toBe(invBefore.reservedQuantity + 2);

      // 2. Sandbox Razorpay signature verification -> PLACED & CAPTURED
      const payInit = await PaymentService.createPaymentOrder(customer.id, order.id, 'upi');
      const gwOrderId = payInit.transaction.gatewayOrderId!;
      const testSecret = process.env.RAZORPAY_KEY_SECRET || 'rzp_test_fallback_secret';
      const gwPaymentId = `pay_qa_${Date.now()}`;
      const expectedSig = crypto
        .createHmac('sha256', testSecret)
        .update(`${gwOrderId}|${gwPaymentId}`)
        .digest('hex');

      await PaymentService.verifyClientPayment(
        customer.id,
        {
          orderId: order.id,
          razorpayOrderId: gwOrderId,
          razorpayPaymentId: gwPaymentId,
          razorpaySignature: expectedSig,
          methodDetail: 'upi',
        },
        testSecret
      );

      const paidOrder = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
      expect(paidOrder.status).toBe(OrderStatus.PLACED);
      expect(paidOrder.paymentStatus).toBe(PaymentState.PAID);

      // 3. Warehouse dark-store fulfillment transitions: START_PICKING -> MARK_PACKED -> READY_FOR_PICKUP
      const fo = order.fulfillmentOrders[0]!;
      await WarehouseService.transitionFulfillmentOrder(whManager.id, fo.id, 'START_PICKING');
      await WarehouseService.transitionFulfillmentOrder(whManager.id, fo.id, 'MARK_PACKED');
      await WarehouseService.transitionFulfillmentOrder(whManager.id, fo.id, 'READY_FOR_PICKUP');

      // 4. Nearest online delivery partner dispatch, acceptance, pickup & transit
      const assigned = await DeliveryService.assignOrderToPartner(fo.id);
      await DeliveryService.respondToAssignment(rider.id, assigned.assignmentId, 'ACCEPT');
      await DeliveryService.updateTransitStatus(rider.id, assigned.assignmentId, 'PICKED_UP', {
        latitude: Number(wh.latitude),
        longitude: Number(wh.longitude),
      });
      await DeliveryService.updateTransitStatus(
        rider.id,
        assigned.assignmentId,
        'OUT_FOR_DELIVERY',
        {
          latitude: Number(address.latitude),
          longitude: Number(address.longitude),
        }
      );

      // 5. Customer fetches decrypted handover OTP PIN & rider verifies OTP completion
      const customerDetail = await PostOrderService.getCustomerOrderDetail(customer.id, order.id);
      const otpPin = customerDetail.fulfillmentOrders[0]?.deliveryOtp;
      expect(otpPin).toMatch(/^\d{4}$/);

      const completion = await DeliveryService.verifyOtpAndComplete(
        rider.id,
        assigned.assignmentId,
        {
          otp: otpPin!,
          codCollected: true,
          latitude: Number(address.latitude),
          longitude: Number(address.longitude),
        }
      );
      expect(completion.assignment.status).toBe('DELIVERED');
      expect(completion.earning.status).toBe('CREDITED');

      // 6. Comprehensive post-delivery audit across all financial, inventory, invoice & notification tables
      const [finalOrder, finalInv, finalTx, invoice, commission, notifications] = await Promise.all([
        prisma.order.findUniqueOrThrow({ where: { id: order.id } }),
        prisma.warehouseInventory.findUniqueOrThrow({ where: { id: invBefore.id } }),
        prisma.paymentTransaction.findFirstOrThrow({ where: { orderId: order.id } }),
        prisma.invoice.findUnique({ where: { fulfillmentOrderId: fo.id }, include: { items: true } }),
        prisma.sellerCommission.findUnique({ where: { fulfillmentOrderId: fo.id } }),
        prisma.notification.findMany({ where: { userId: customer.id } }),
      ]);

      expect(finalOrder.status).toBe(OrderStatus.DELIVERED);
      expect(finalInv.reservedQuantity).toBe(invBefore.reservedQuantity);
      expect(finalInv.totalQuantity).toBe(invBefore.totalQuantity - 2);
      expect(finalTx.status).toBe(PaymentTransactionStatus.CAPTURED);
      expect(invoice).not.toBeNull();
      expect(invoice!.items.length).toBeGreaterThanOrEqual(1);
      expect(Number(invoice!.grandTotal)).toBeGreaterThan(0);
      expect(commission).not.toBeNull();
      expect(Number(commission!.commissionAmount) + Number(commission!.netSellerPayable)).toBeLessThanOrEqual(
        Number(commission!.grossAmount) + 0.01
      );
      expect(notifications.some((n) => n.title.includes(order.orderNumber))).toBe(true);
    } finally {
      // Restore seeded stock & clean up test notifications cleanly
      await prisma.warehouseInventory.update({
        where: { id: invBefore.id },
        data: {
          availableQuantity: invBefore.availableQuantity,
          reservedQuantity: invBefore.reservedQuantity,
          totalQuantity: invBefore.totalQuantity,
        },
      });
    }
  });

  it('enforces RBAC permission matrix separation across all non-privileged roles', async () => {
    const roles = ['SELLER', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'DELIVERY_PARTNER', 'CUSTOMER_SUPPORT', 'CUSTOMER'] as const;
    for (const role of roles) {
      const perms = ROLE_PERMISSION_MAP[role];
      expect(perms).not.toContain('role.manage');
      expect(perms).not.toContain('seller.approve');
      expect(perms).not.toContain('settings.manage');
    }
    expect(ROLE_PERMISSION_MAP.ADMIN).not.toContain('role.manage');
    expect(ROLE_PERMISSION_MAP.SUPER_ADMIN).toContain('role.manage');

    // Cross-portal Ticket escalation & data leak protection check using SessionUser check
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });
    const rider = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000006' } });
    const riderActor: SessionUser = {
      id: rider.id,
      email: rider.email,
      phone: rider.phone,
      fullName: 'Rider',
      activeRole: 'DELIVERY_PARTNER',
      roles: ['DELIVERY_PARTNER'],
      permissions: ROLE_PERMISSION_MAP.DELIVERY_PARTNER,
    };

    const existingOrder = await prisma.order.findFirstOrThrow({ where: { userId: customer.id } });
    await expect(PostOrderService.getCustomerOrderDetail(riderActor.id, existingOrder.id)).rejects.toThrow(
      ForbiddenError
    );
  });
});
