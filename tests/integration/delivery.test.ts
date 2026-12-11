// @vitest-environment node
import { afterAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, ConflictError, ValidationError } from '@/lib/errors';
import { hashTokenSha256 } from '@/lib/crypto/tokens';
import { DeliveryService } from '@/modules/delivery/delivery.service';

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

describe('Delivery Partner & Last-Mile OTP Database Integration', () => {
  const createdOrderIds: string[] = [];
  let tempPartnerUserId: string | null = null;

  afterAll(async () => {
    for (const id of createdOrderIds) {
      await prisma.order.deleteMany({ where: { id } });
    }
    if (tempPartnerUserId) {
      await prisma.user.deleteMany({ where: { id: tempPartnerUserId } });
    }
    // Restore seeded partner availability
    const seededRider = await prisma.user.findUnique({ where: { phone: '9000000006' } });
    if (seededRider) {
      await prisma.deliveryPartner.updateMany({
        where: { userId: seededRider.id },
        data: { isOnline: true, isAvailable: true },
      });
    }
    await prisma.$disconnect();
  });

  it('blocks unapproved partner from going online, approves KYC, prevents duplicate assignment, and completes delivery via OTP', async () => {
    const ts = Date.now().toString().slice(-6);
    const phone = `9765${ts}`;
    const reg = await DeliveryService.registerPartner({
      fullName: 'Test Fleet Rider',
      phone,
      email: `rider.${ts}@quickora.test`,
      password: 'Password@123',
      vehicleType: 'EV_SCOOTER',
      vehicleNumber: 'MH02EQ9999',
      licenseNumber: 'MH0220229999999',
    });
    tempPartnerUserId = reg.user.id;

    // Pending KYC partner cannot go online
    await expect(
      DeliveryService.setAvailability(reg.user.id, { isOnline: true })
    ).rejects.toThrow(BusinessRuleError);

    await DeliveryService.submitKyc(reg.user.id, {
      documents: [
        {
          docType: 'DRIVING_LICENSE',
          fileKey: 'delivery-kyc/test-dl.png',
          fileName: 'test-dl.png',
          mimeType: 'image/png',
        },
      ],
    });

    const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'superadmin@quickora.in' } });
    await DeliveryService.approvePartnerKyc(
      reg.partner.id,
      { id: admin.id, role: 'SUPER_ADMIN' },
      'APPROVE'
    );

    const onlinePartner = await DeliveryService.setAvailability(reg.user.id, {
      isOnline: true,
      latitude: 19.0598,
      longitude: 72.8296,
    });
    expect(onlinePartner.isOnline).toBe(true);

    // Create a READY_FOR_PICKUP consignment at WH-MUM-BND with known OTP 7391
    const wh = await prisma.warehouse.findUniqueOrThrow({ where: { code: 'WH-MUM-BND' } });
    const seller = await prisma.seller.findFirstOrThrow();
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });

    const parentOrder = await prisma.order.create({
      data: {
        orderNumber: `QK-DP-${ts}`,
        userId: customer.id,
        idempotencyKey: `vitest-dp-${ts}`,
        status: 'READY_FOR_PICKUP',
        paymentMethod: 'COD',
        paymentStatus: 'PENDING',
        subtotalAmount: 200,
        totalAmount: 200,
        address: {
          create: {
            recipientName: 'Ananya Iyer',
            phone: '9000000008',
            line1: 'Hill Road Bandra',
            city: 'Mumbai',
            state: 'Maharashtra',
            stateCode: '27',
            pincode: '400050',
            latitude: 19.0554,
            longitude: 72.8266,
          },
        },
        fulfillmentOrders: {
          create: {
            childOrderNumber: `QK-DP-${ts}-C1`,
            warehouseId: wh.id,
            sellerId: seller.id,
            status: 'READY_FOR_PICKUP',
            subtotalAmount: 200,
            totalAmount: 200,
            deliveryOtpHash: hashTokenSha256('7391'),
          },
        },
      },
      include: { fulfillmentOrders: true },
    });
    createdOrderIds.push(parentOrder.id);
    const childId = parentOrder.fulfillmentOrders[0]!.id;

    // Assign directly to our new test rider
    const assigned = await DeliveryService.assignOrderToPartner(childId, reg.partner.id);
    expect(assigned.partnerId).toBe(reg.partner.id);

    // Duplicate assignment prevented by state + partial unique index
    await expect(
      DeliveryService.assignOrderToPartner(childId, reg.partner.id)
    ).rejects.toThrow(BusinessRuleError);

    // Raw DB duplicate active insert blocked by partial unique index (uq_active_delivery_assignment)
    await expect(
      prisma.deliveryAssignment.create({
        data: {
          fulfillmentOrderId: childId,
          partnerId: reg.partner.id,
          status: 'ACCEPTED',
        },
      })
    ).rejects.toThrow();

    await DeliveryService.respondToAssignment(reg.user.id, assigned.assignmentId, 'ACCEPT');
    await DeliveryService.updateTransitStatus(reg.user.id, assigned.assignmentId, 'PICKED_UP', {
      latitude: 19.0596,
      longitude: 72.8295,
    });
    await DeliveryService.updateTransitStatus(
      reg.user.id,
      assigned.assignmentId,
      'OUT_FOR_DELIVERY',
      { latitude: 19.057, longitude: 72.828 }
    );

    // Wrong OTP rejected and increments attempt counter
    await expect(
      DeliveryService.verifyOtpAndComplete(reg.user.id, assigned.assignmentId, {
        otp: '0000',
        codCollected: true,
      })
    ).rejects.toThrow(ValidationError);

    // Correct OTP completes delivery, credits earnings & marks COD PAID
    const completed = await DeliveryService.verifyOtpAndComplete(
      reg.user.id,
      assigned.assignmentId,
      {
        otp: '7391',
        codCollected: true,
        latitude: 19.0554,
        longitude: 72.8266,
      }
    );
    expect(completed.assignment.status).toBe('DELIVERED');
    expect(Number(completed.earning.totalAmount)).toBeGreaterThan(25);

    const updatedParent = await prisma.order.findUniqueOrThrow({ where: { id: parentOrder.id } });
    expect(updatedParent.status).toBe('DELIVERED');
    expect(updatedParent.paymentStatus).toBe('PAID');

    // Keep unused import check clean by asserting ConflictError class exists if needed
    expect(ConflictError).toBeDefined();
  });
});
