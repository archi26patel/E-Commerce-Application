import {
  InventoryMovementType,
  OrderStatus,
  PaymentState,
  PostOrderRequestStatus,
  Prisma,
  ReservationStatus,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { decryptSensitiveText } from '@/lib/crypto/tokens';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '@/lib/errors';
import { OrderLifecycleService } from './order-lifecycle.service';
import { RealtimeBus } from '@/lib/realtime/bus';

export class PostOrderService {
  static async getCustomerOrderDetail(userId: string, orderId: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        address: true,
        fulfillmentOrders: {
          include: {
            warehouse: { select: { id: true, code: true, name: true, city: true, addressLine: true } },
            seller: { select: { id: true, storeName: true, sellerCode: true } },
            items: true,
            invoice: { select: { id: true, invoiceNumber: true } },
            deliveryAssignments: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              include: {
                partner: {
                  select: {
                    partnerCode: true,
                    vehicleType: true,
                    vehicleNumber: true,
                    currentLat: true,
                    currentLng: true,
                    user: { select: { phone: true, profile: { select: { fullName: true } } } },
                  },
                },
              },
            },
          },
        },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        returnRequests: { orderBy: { createdAt: 'desc' } },
        replacementRequests: { orderBy: { createdAt: 'desc' } },
        cancellations: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.userId !== userId) {
      throw new ForbiddenError('You do not have permission to view this order');
    }

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      subtotalAmount: Number(order.subtotalAmount),
      discountAmount: Number(order.discountAmount),
      deliveryFee: Number(order.deliveryFee),
      handlingFee: Number(order.handlingFee),
      taxAmount: Number(order.taxAmount),
      totalAmount: Number(order.totalAmount),
      couponCode: order.couponCode,
      placedAt: order.placedAt.toISOString(),
      address: order.address
        ? {
            ...order.address,
            latitude: Number(order.address.latitude),
            longitude: Number(order.address.longitude),
          }
        : null,
      fulfillmentOrders: order.fulfillmentOrders.map((fo) => {
        let deliveryOtp: string | null = null;
        if (fo.deliveryOtpEncrypted) {
          try {
            deliveryOtp = decryptSensitiveText(fo.deliveryOtpEncrypted);
          } catch {
            deliveryOtp = null;
          }
        }
        const activeAssign = fo.deliveryAssignments[0];
        return {
          id: fo.id,
          childOrderNumber: fo.childOrderNumber,
          status: fo.status,
          subtotalAmount: Number(fo.subtotalAmount),
          discountAmount: Number(fo.discountAmount),
          taxAmount: Number(fo.taxAmount),
          totalAmount: Number(fo.totalAmount),
          deliveryOtp,
          estimatedDeliveryAt: fo.estimatedDeliveryAt?.toISOString() ?? null,
          deliveredAt: fo.deliveredAt?.toISOString() ?? null,
          warehouse: fo.warehouse,
          seller: fo.seller,
          invoice: fo.invoice,
          deliveryPartner: activeAssign
            ? {
                assignmentStatus: activeAssign.status,
                partnerCode: activeAssign.partner.partnerCode,
                name: activeAssign.partner.user.profile?.fullName ?? 'Delivery Partner',
                phone: activeAssign.partner.user.phone,
                vehicleType: activeAssign.partner.vehicleType,
                vehicleNumber: activeAssign.partner.vehicleNumber,
                currentLat: activeAssign.partner.currentLat
                  ? Number(activeAssign.partner.currentLat)
                  : null,
                currentLng: activeAssign.partner.currentLng
                  ? Number(activeAssign.partner.currentLng)
                  : null,
              }
            : null,
          items: fo.items.map((i) => ({
            ...i,
            unitMrp: Number(i.unitMrp),
            unitPrice: Number(i.unitPrice),
            taxableAmount: Number(i.taxableAmount),
            gstRate: Number(i.gstRate),
            cgstAmount: Number(i.cgstAmount),
            sgstAmount: Number(i.sgstAmount),
            igstAmount: Number(i.igstAmount),
            lineTotal: Number(i.lineTotal),
          })),
        };
      }),
      statusHistory: order.statusHistory.map((h) => ({
        ...h,
        createdAt: h.createdAt.toISOString(),
      })),
      returnRequests: order.returnRequests.map((r) => ({
        ...r,
        refundAmount: Number(r.refundAmount),
        createdAt: r.createdAt.toISOString(),
      })),
      replacementRequests: order.replacementRequests.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
      cancellations: order.cancellations.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  static async cancelOrder(userId: string, orderId: string, reason: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        fulfillmentOrders: true,
        inventoryReservations: { where: { status: ReservationStatus.ACTIVE } },
      },
    });
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own order');
    }

    const nonCancellableStatuses: OrderStatus[] = [
      OrderStatus.PICKED_UP,
      OrderStatus.OUT_FOR_DELIVERY,
      OrderStatus.DELIVERED,
      OrderStatus.CANCELLED,
      OrderStatus.REFUNDED,
    ];
    if (
      nonCancellableStatuses.includes(order.status) ||
      order.fulfillmentOrders.some((f) => nonCancellableStatuses.includes(f.status))
    ) {
      throw new BusinessRuleError(
        `Order cannot be cancelled after rider pickup or delivery (current status: ${order.status})`
      );
    }

    const requiresRefund = order.paymentStatus === PaymentState.PAID;
    const targetStatus = requiresRefund ? OrderStatus.REFUND_PENDING : OrderStatus.CANCELLED;

    const cancelled = await prisma.$transaction(async (tx) => {
      // Release all active reserved stock back to available
      for (const res of order.inventoryReservations) {
        const locked = await tx.$queryRaw<
          Array<{ id: string; available_quantity: number; reserved_quantity: number }>
        >(Prisma.sql`
          SELECT id, available_quantity, reserved_quantity
          FROM warehouse_inventory
          WHERE warehouse_id = ${res.warehouseId}::uuid
            AND variant_id = ${res.variantId}::uuid
            AND seller_id = ${res.sellerId}::uuid
          FOR UPDATE
        `);
        const inv = locked[0];
        if (inv && inv.reserved_quantity >= res.quantity) {
          await tx.warehouseInventory.update({
            where: { id: inv.id },
            data: {
              availableQuantity: { increment: res.quantity },
              reservedQuantity: { decrement: res.quantity },
            },
          });
          await tx.inventoryMovement.create({
            data: {
              warehouseId: res.warehouseId,
              variantId: res.variantId,
              sellerId: res.sellerId,
              movementType: InventoryMovementType.RELEASE,
              quantityDelta: res.quantity,
              beforeAvailable: inv.available_quantity,
              afterAvailable: inv.available_quantity + res.quantity,
              referenceType: 'ORDER_CANCELLATION',
              referenceId: order.orderNumber,
              notes: `Released reserved stock on customer cancel: ${reason}`,
              actorId: userId,
            },
          });
        }
        await tx.inventoryReservation.update({
          where: { id: res.id },
          data: { status: ReservationStatus.RELEASED },
        });
      }

      // Cancel any un-picked delivery offers
      await tx.deliveryAssignment.updateMany({
        where: {
          fulfillmentOrder: { parentOrderId: orderId },
          status: { in: ['OFFERED', 'ACCEPTED'] },
        },
        data: { status: 'CANCELLED', rejectionReason: 'Customer cancelled order' },
      });

      await tx.fulfillmentOrder.updateMany({
        where: { parentOrderId: orderId },
        data: { status: targetStatus },
      });

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: targetStatus },
      });

      await tx.orderCancellation.create({
        data: {
          parentOrderId: orderId,
          requestedBy: userId,
          reason,
          status: PostOrderRequestStatus.APPROVED,
          refundInitiated: requiresRefund,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: orderId,
          fromStatus: order.status,
          toStatus: targetStatus,
          actorId: userId,
          actorRole: 'CUSTOMER',
          notes: `Cancelled by customer: ${reason}`,
        },
      });

      return updatedOrder;
    });

    RealtimeBus.publish(`order:${orderId}`, 'ORDER_STATUS_UPDATED', {
      orderId,
      status: cancelled.status,
      reason: 'CUSTOMER_CANCELLED',
    });
    RealtimeBus.publish(`user:${userId}`, 'ORDER_STATUS_UPDATED', {
      orderId,
      status: cancelled.status,
    });
    RealtimeBus.publish('admin:feed', 'ORDER_STATUS_UPDATED', {
      orderId,
      status: cancelled.status,
    });
    for (const fo of order.fulfillmentOrders) {
      RealtimeBus.publish(`warehouse:${fo.warehouseId}`, 'INVENTORY_UPDATED', {
        warehouseId: fo.warehouseId,
        orderId,
        reason: 'ORDER_CANCELLED_RELEASE',
      });
    }

    return cancelled;
  }

  static async requestReturn(
    userId: string,
    orderId: string,
    input: { fulfillmentOrderId: string; reason: string; description?: string }
  ) {
    const fo = await prisma.fulfillmentOrder.findUnique({
      where: { id: input.fulfillmentOrderId },
      include: { parentOrder: true },
    });
    if (!fo || fo.parentOrderId !== orderId || fo.parentOrder.userId !== userId) {
      throw new NotFoundError('Consignment not found on your order');
    }
    OrderLifecycleService.assertValidTransition(fo.status, OrderStatus.RETURN_REQUESTED);

    const createdReturn = await prisma.$transaction(async (tx) => {
      const req = await tx.returnRequest.create({
        data: {
          parentOrderId: orderId,
          fulfillmentOrderId: fo.id,
          userId,
          reason: input.reason,
          description: input.description ?? null,
          status: PostOrderRequestStatus.REQUESTED,
          refundAmount: fo.totalAmount,
        },
      });

      await tx.fulfillmentOrder.update({
        where: { id: fo.id },
        data: { status: OrderStatus.RETURN_REQUESTED },
      });

      await OrderLifecycleService.syncParentOrderStatus(tx, orderId);

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: orderId,
          fulfillmentOrderId: fo.id,
          fromStatus: fo.status,
          toStatus: OrderStatus.RETURN_REQUESTED,
          actorId: userId,
          actorRole: 'CUSTOMER',
          notes: `Return requested: ${input.reason}`,
        },
      });

      return req;
    });

    RealtimeBus.publish(`order:${orderId}`, 'ORDER_STATUS_UPDATED', {
      orderId,
      fulfillmentOrderId: fo.id,
      status: OrderStatus.RETURN_REQUESTED,
    });
    RealtimeBus.publish('admin:feed', 'ORDER_STATUS_UPDATED', {
      orderId,
      fulfillmentOrderId: fo.id,
      status: OrderStatus.RETURN_REQUESTED,
    });

    return createdReturn;
  }

  static async requestReplacement(
    userId: string,
    orderId: string,
    input: { fulfillmentOrderId: string; reason: string }
  ) {
    const fo = await prisma.fulfillmentOrder.findUnique({
      where: { id: input.fulfillmentOrderId },
      include: { parentOrder: true },
    });
    if (!fo || fo.parentOrderId !== orderId || fo.parentOrder.userId !== userId) {
      throw new NotFoundError('Consignment not found on your order');
    }
    OrderLifecycleService.assertValidTransition(fo.status, OrderStatus.REPLACEMENT_REQUESTED);

    return prisma.$transaction(async (tx) => {
      const req = await tx.replacementRequest.create({
        data: {
          parentOrderId: orderId,
          fulfillmentOrderId: fo.id,
          userId,
          reason: input.reason,
          status: PostOrderRequestStatus.REQUESTED,
        },
      });

      await tx.fulfillmentOrder.update({
        where: { id: fo.id },
        data: { status: OrderStatus.REPLACEMENT_REQUESTED },
      });

      await OrderLifecycleService.syncParentOrderStatus(tx, orderId);

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: orderId,
          fulfillmentOrderId: fo.id,
          fromStatus: fo.status,
          toStatus: OrderStatus.REPLACEMENT_REQUESTED,
          actorId: userId,
          actorRole: 'CUSTOMER',
          notes: `Replacement requested: ${input.reason}`,
        },
      });

      return req;
    });
  }
}
