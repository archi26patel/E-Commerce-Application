// @vitest-environment node
import crypto from 'crypto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import { UnauthorizedError } from '@/lib/errors';
import { CartService } from '@/modules/cart/cart.service';
import { CheckoutService } from '@/modules/orders/checkout.service';
import { PaymentService } from '@/modules/payments/payment.service';
import { InvoiceCommissionService } from '@/modules/finance/invoice-commission.service';
import { RazorpayAdapter } from '@/services/integrations/razorpay.adapter';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';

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

describe('Payment Verification, Webhooks, Refunds, GST Invoices & Settlement Integration', () => {
  const createdOrderIds: string[] = [];
  const createdSettlementIds: string[] = [];
  const createdWebhookEventIds: string[] = [];

  afterAll(async () => {
    for (const sid of createdSettlementIds) {
      await prisma.sellerSettlement.deleteMany({ where: { id: sid } });
    }
    for (const eid of createdWebhookEventIds) {
      await prisma.paymentWebhookEvent.deleteMany({ where: { eventId: eid } });
    }
    for (const id of createdOrderIds) {
      await prisma.inventoryReservation.deleteMany({ where: { orderId: id } });
      await prisma.financialLedger.deleteMany({ where: { orderId: id } });
      await prisma.order.deleteMany({ where: { id } });
    }
    await prisma.$disconnect();
  });

  it('verifies Razorpay signatures timing-safely, prevents duplicate webhooks, processes partial/full refunds, and generates GST invoices + commissions', async () => {
    const testSecret = 'rzp_test_secret_vitest_key_12345';
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'superadmin@quickora.in' } });
    const address = await prisma.userAddress.findFirstOrThrow({ where: { userId: customer.id } });
    const wh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } });
    const mangoVariant = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: 'FF-MNG-500' },
    });

    const invBefore = await prisma.warehouseInventory.findFirstOrThrow({
      where: { warehouseId: wh.id, variantId: mangoVariant.id },
    });

    const { cartId } = await CartService.resolveOrCreateCart(customer.id);
    await prisma.cartItem.deleteMany({ where: { cartId } });
    await CartService.addItem(customer.id, {
      variantId: mangoVariant.id,
      warehouseId: wh.id,
      quantity: 2,
    });

    const placed = await CheckoutService.placeOrder(customer.id, {
      addressId: address.id,
      paymentMethod: 'RAZORPAY',
      idempotencyKey: `pay-test-${Date.now()}`,
    });
    createdOrderIds.push(placed.order.id);
    expect(placed.order.status).toBe('PENDING_PAYMENT');

    const gwOrder = await PaymentService.createPaymentOrder(customer.id, placed.order.id, 'upi');
    const rzpOrderId = gwOrder.transaction.gatewayOrderId!;
    const rzpPaymentId = `pay_vitest_${Date.now()}`;

    // Invalid signature rejected
    await expect(
      PaymentService.verifyClientPayment(
        customer.id,
        {
          orderId: placed.order.id,
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: rzpPaymentId,
          razorpaySignature: 'tampered_invalid_signature_000000',
        },
        testSecret
      )
    ).rejects.toThrow(UnauthorizedError);

    // Valid HMAC signature captures order & posts FinancialLedger
    const validSig = RazorpayAdapter.computePaymentSignature(rzpOrderId, rzpPaymentId, testSecret);
    const verified = await PaymentService.verifyClientPayment(
      customer.id,
      {
        orderId: placed.order.id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: validSig,
        methodDetail: 'upi',
      },
      testSecret
    );
    expect(verified.transaction.status).toBe('CAPTURED');

    const paidOrder = await prisma.order.findUniqueOrThrow({
      where: { id: placed.order.id },
      include: { fulfillmentOrders: true },
    });
    expect(paidOrder.paymentStatus).toBe('PAID');
    expect(paidOrder.status).toBe('PLACED');

    // Webhook signature + duplicate event deduplication
    const webhookEventId = `evt_vitest_${Date.now()}`;
    createdWebhookEventIds.push(webhookEventId);
    const rawBody = JSON.stringify({
      id: webhookEventId,
      event: 'payment.captured',
      payload: { payment: { entity: { id: rzpPaymentId, order_id: rzpOrderId, method: 'upi' } } },
    });

    await expect(
      PaymentService.processWebhookEvent(rawBody, 'bad_webhook_sig', testSecret)
    ).rejects.toThrow(UnauthorizedError);

    const whSig = crypto.createHmac('sha256', testSecret).update(rawBody).digest('hex');
    const firstWh = await PaymentService.processWebhookEvent(rawBody, whSig, testSecret);
    expect(firstWh.duplicate).toBe(false);
    const dupWh = await PaymentService.processWebhookEvent(rawBody, whSig, testSecret);
    expect(dupWh.duplicate).toBe(true);

    // Generate GST Invoice & Commission for delivered child order
    const childId = paidOrder.fulfillmentOrders[0]!.id;
    const fin = await InvoiceCommissionService.generateInvoiceAndCommission(childId);
    expect(fin.invoice.invoiceNumber).toContain('QK-INV');
    expect(Number(fin.commission.commissionAmount)).toBeGreaterThan(0);

    // Generate Settlement batch & mark PAID
    const batches = await AdminFinanceService.generateSettlements(
      { id: admin.id, role: 'SUPER_ADMIN' },
      paidOrder.fulfillmentOrders[0]!.sellerId
    );
    expect(batches.length).toBe(1);
    createdSettlementIds.push(batches[0]!.id);

    const settled = await AdminFinanceService.updateSettlementStatus(
      batches[0]!.id,
      { id: admin.id, role: 'SUPER_ADMIN' },
      { status: 'PAID', utrNumber: `UTRVT${Date.now()}` }
    );
    expect(settled.status).toBe('PAID');

    // Partial refund then remaining refund
    const partial = await PaymentService.issueRefund(
      placed.order.id,
      { id: admin.id, role: 'SUPER_ADMIN' },
      { amountRupees: 50, reason: 'Partial missing item adjustment' }
    );
    expect(partial.amountPaise).toBe(5000);

    const afterPartial = await prisma.order.findUniqueOrThrow({ where: { id: placed.order.id } });
    expect(afterPartial.paymentStatus).toBe('PARTIAL_REFUND');

    await PaymentService.issueRefund(
      placed.order.id,
      { id: admin.id, role: 'SUPER_ADMIN' },
      { reason: 'Complete remaining refund' }
    );
    const afterFull = await prisma.order.findUniqueOrThrow({ where: { id: placed.order.id } });
    expect(afterFull.paymentStatus).toBe('REFUNDED');
    expect(afterFull.status).toBe('REFUNDED');

    // Restore inventory baseline cleanly
    await prisma.warehouseInventory.update({
      where: { id: invBefore.id },
      data: {
        availableQuantity: invBefore.availableQuantity,
        reservedQuantity: invBefore.reservedQuantity,
        totalQuantity: invBefore.totalQuantity,
      },
    });
  });

  it('releases reserved inventory when online payment fails', async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });
    const address = await prisma.userAddress.findFirstOrThrow({ where: { userId: customer.id } });
    const wh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } });
    const mangoVariant = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: 'FF-MNG-500' },
    });

    const invBefore = await prisma.warehouseInventory.findFirstOrThrow({
      where: { warehouseId: wh.id, variantId: mangoVariant.id },
    });

    const { cartId } = await CartService.resolveOrCreateCart(customer.id);
    await prisma.cartItem.deleteMany({ where: { cartId } });
    await CartService.addItem(customer.id, {
      variantId: mangoVariant.id,
      warehouseId: wh.id,
      quantity: 1,
    });

    const placed = await CheckoutService.placeOrder(customer.id, {
      addressId: address.id,
      paymentMethod: 'RAZORPAY',
      idempotencyKey: `fail-test-${Date.now()}`,
    });
    createdOrderIds.push(placed.order.id);
    const gwOrder = await PaymentService.createPaymentOrder(customer.id, placed.order.id);

    const failedOrder = await PaymentService.handlePaymentFailure(customer.id, {
      orderId: placed.order.id,
      razorpayOrderId: gwOrder.transaction.gatewayOrderId!,
      failureCode: 'BAD_REQUEST_ERROR',
      failureDescription: 'UPI PIN incorrect',
    });
    expect(failedOrder.status).toBe('PAYMENT_FAILED');
    expect(failedOrder.paymentStatus).toBe('FAILED');

    const invAfterFail = await prisma.warehouseInventory.findUniqueOrThrow({
      where: { id: invBefore.id },
    });
    expect(invAfterFail.availableQuantity).toBe(invBefore.availableQuantity);
    expect(invAfterFail.reservedQuantity).toBe(invBefore.reservedQuantity);
  });
});
