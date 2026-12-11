import {
  InventoryMovementType,
  LedgerDirection,
  LedgerEntryType,
  OrderStatus,
  PaymentMethod,
  PaymentState,
  PaymentTransactionStatus,
  Prisma,
  RefundStatus,
  ReservationStatus,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';
import { OrderLifecycleService } from '@/modules/orders/order-lifecycle.service';
import { RazorpayAdapter } from '@/services/integrations/razorpay.adapter';
import { getServerEnv } from '@/lib/env';
import { fromPaise, roundCurrency, toPaise } from '@/utils/format';
import { RealtimeBus } from '@/lib/realtime/bus';

export class PaymentService {
  static async createPaymentOrder(
    userId: string,
    orderId: string,
    preferredMethod?: string
  ) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.userId !== userId) {
      throw new ForbiddenError('Cannot initiate payment for another customer order');
    }
    if (order.paymentMethod !== PaymentMethod.RAZORPAY) {
      throw new BusinessRuleError('Order is configured for Cash on Delivery, not online payment');
    }
    if (order.paymentStatus === PaymentState.PAID) {
      throw new BusinessRuleError('Order payment is already captured');
    }

    const existing = await prisma.paymentTransaction.findFirst({
      where: {
        orderId: order.id,
        status: PaymentTransactionStatus.CREATED,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existing?.gatewayOrderId) {
      return {
        transaction: existing,
        keyId: getServerEnv().RAZORPAY_KEY_ID || null,
        razorpayConfigured: RazorpayAdapter.isLiveSdkConfigured(),
        supportedMethods: ['upi', 'card', 'netbanking', 'wallet'],
      };
    }

    const amountPaise = toPaise(Number(order.totalAmount));
    const gatewayOrder = await RazorpayAdapter.createGatewayOrder({
      amountPaise,
      receipt: order.orderNumber,
      notes: { orderId: order.id, orderNumber: order.orderNumber },
    });

    const txRecord = await prisma.paymentTransaction.create({
      data: {
        orderId: order.id,
        gateway: 'RAZORPAY',
        gatewayOrderId: gatewayOrder.id,
        methodDetail: preferredMethod ?? null,
        amountPaise,
        currency: 'INR',
        status: PaymentTransactionStatus.CREATED,
        idempotencyKey: `payord-${order.id}-${gatewayOrder.id}`,
        rawResponse: JSON.parse(JSON.stringify(gatewayOrder)),
      },
    });

    return {
      transaction: txRecord,
      keyId: getServerEnv().RAZORPAY_KEY_ID || null,
      razorpayConfigured: RazorpayAdapter.isLiveSdkConfigured(),
      supportedMethods: ['upi', 'card', 'netbanking', 'wallet'],
    };
  }

  static async verifyClientPayment(
    userId: string,
    input: {
      orderId: string;
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
      methodDetail?: string;
    },
    secretOverride?: string
  ) {
    const order = await prisma.order.findUnique({ where: { id: input.orderId } });
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.userId !== userId) {
      throw new ForbiddenError('Unauthorized order payment verification');
    }

    const txRecord = await prisma.paymentTransaction.findFirst({
      where: {
        orderId: order.id,
        gatewayOrderId: input.razorpayOrderId,
      },
    });
    if (!txRecord) {
      throw new NotFoundError('Matching payment order record not found');
    }

    // Idempotent duplicate verification return cleanly
    if (txRecord.status === PaymentTransactionStatus.CAPTURED) {
      return { transaction: txRecord, deduplicated: true };
    }

    const signatureValid = RazorpayAdapter.verifyPaymentSignature({
      razorpayOrderId: input.razorpayOrderId,
      razorpayPaymentId: input.razorpayPaymentId,
      razorpaySignature: input.razorpaySignature,
      secretOverride,
    });

    if (!signatureValid) {
      throw new UnauthorizedError('Invalid Razorpay payment signature');
    }

    const captured = await prisma.$transaction(async (tx) => {
      const updatedTx = await tx.paymentTransaction.update({
        where: { id: txRecord.id },
        data: {
          gatewayPaymentId: input.razorpayPaymentId,
          gatewaySignature: input.razorpaySignature,
          ...(input.methodDetail ? { methodDetail: input.methodDetail } : {}),
          status: PaymentTransactionStatus.CAPTURED,
          verifiedAt: new Date(),
        },
      });

      const nextStatus =
        order.status === OrderStatus.PENDING_PAYMENT || order.status === OrderStatus.PAYMENT_FAILED
          ? OrderStatus.PLACED
          : order.status;

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentState.PAID,
          status: nextStatus,
        },
      });

      if (nextStatus === OrderStatus.PLACED) {
        await tx.fulfillmentOrder.updateMany({
          where: {
            parentOrderId: order.id,
            status: { in: [OrderStatus.PENDING_PAYMENT, OrderStatus.PAYMENT_FAILED] },
          },
          data: { status: OrderStatus.PLACED },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: order.id,
          fromStatus: order.status,
          toStatus: nextStatus,
          actorId: userId,
          actorRole: 'CUSTOMER',
          notes: `Payment captured (${input.methodDetail ?? 'razorpay'}: ${input.razorpayPaymentId})`,
        },
      });

      await tx.financialLedger.create({
        data: {
          entryType: LedgerEntryType.ORDER_CAPTURE,
          direction: LedgerDirection.CREDIT,
          amount: fromPaise(updatedTx.amountPaise),
          orderId: order.id,
          referenceNumber: input.razorpayPaymentId,
          notes: `Razorpay payment captured for ${order.orderNumber}`,
        },
      });

      return { updatedTx, nextStatus };
    });

    RealtimeBus.publish(`order:${order.id}`, 'ORDER_STATUS_UPDATED', {
      orderId: order.id,
      status: captured.nextStatus,
      paymentStatus: PaymentState.PAID,
    });
    RealtimeBus.publish(`user:${userId}`, 'ORDER_STATUS_UPDATED', {
      orderId: order.id,
      status: captured.nextStatus,
    });
    RealtimeBus.publish('admin:feed', 'ORDER_STATUS_UPDATED', {
      orderId: order.id,
      status: captured.nextStatus,
    });

    return { transaction: captured.updatedTx, deduplicated: false };
  }

  static async handlePaymentFailure(
    userId: string,
    input: {
      orderId: string;
      razorpayOrderId?: string;
      failureCode?: string;
      failureDescription?: string;
    }
  ) {
    const order = await prisma.order.findUnique({
      where: { id: input.orderId },
      include: { inventoryReservations: { where: { status: ReservationStatus.ACTIVE } } },
    });
    if (!order || order.userId !== userId) {
      throw new NotFoundError('Order not found');
    }
    if (order.paymentStatus === PaymentState.PAID) {
      throw new BusinessRuleError('Cannot mark a paid order as failed');
    }

    return prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.updateMany({
        where: {
          orderId: order.id,
          ...(input.razorpayOrderId ? { gatewayOrderId: input.razorpayOrderId } : {}),
          status: PaymentTransactionStatus.CREATED,
        },
        data: {
          status: PaymentTransactionStatus.FAILED,
          failureCode: input.failureCode ?? 'PAYMENT_FAILED',
          failureDescription: input.failureDescription ?? 'Customer aborted or bank declined payment',
        },
      });

      // Release reserved inventory safely back to dark store availability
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
              referenceType: 'PAYMENT_FAILED',
              referenceId: order.orderNumber,
              notes: 'Released reserved stock after payment failure',
              actorId: userId,
            },
          });
        }
        await tx.inventoryReservation.update({
          where: { id: res.id },
          data: { status: ReservationStatus.RELEASED },
        });
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PAYMENT_FAILED,
          paymentStatus: PaymentState.FAILED,
        },
      });

      await tx.fulfillmentOrder.updateMany({
        where: { parentOrderId: order.id },
        data: { status: OrderStatus.PAYMENT_FAILED },
      });

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.PAYMENT_FAILED,
          actorId: userId,
          actorRole: 'CUSTOMER',
          notes: input.failureDescription ?? 'Payment failure recorded',
        },
      });

      return updatedOrder;
    });
  }

  static async processWebhookEvent(
    rawBody: string,
    signatureHeader: string | null,
    secretOverride?: string
  ) {
    const valid = RazorpayAdapter.verifyWebhookSignature(rawBody, signatureHeader, secretOverride);
    if (!valid) {
      throw new UnauthorizedError('Invalid webhook signature');
    }

    const event = JSON.parse(rawBody) as {
      id?: string;
      event: string;
      created_at?: number;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            method?: string;
            amount?: number;
            error_code?: string;
            error_description?: string;
          };
        };
      };
    };

    const eventId =
      event.id ||
      `${event.event}:${event.payload?.payment?.entity?.id ?? Date.now()}`;

    try {
      const eventRecord = await prisma.paymentWebhookEvent.create({
        data: {
          gateway: 'RAZORPAY',
          eventId,
          eventType: event.event,
          payload: JSON.parse(rawBody),
          signatureValid: true,
          processed: false,
        },
      });

      const paymentEntity = event.payload?.payment?.entity;

      if (event.event === 'payment.captured' && paymentEntity?.order_id && paymentEntity?.id) {
        const txRecord = await prisma.paymentTransaction.findUnique({
          where: { gatewayOrderId: paymentEntity.order_id },
          include: { order: true },
        });

        if (txRecord && txRecord.status !== PaymentTransactionStatus.CAPTURED) {
          await prisma.$transaction(async (tx) => {
            await tx.paymentTransaction.update({
              where: { id: txRecord.id },
              data: {
                gatewayPaymentId: paymentEntity.id,
                methodDetail: paymentEntity.method ?? txRecord.methodDetail,
                status: PaymentTransactionStatus.CAPTURED,
                verifiedAt: new Date(),
              },
            });

            const nextStatus =
              txRecord.order.status === OrderStatus.PENDING_PAYMENT
                ? OrderStatus.PLACED
                : txRecord.order.status;

            await tx.order.update({
              where: { id: txRecord.orderId },
              data: { paymentStatus: PaymentState.PAID, status: nextStatus },
            });

            if (nextStatus === OrderStatus.PLACED) {
              await tx.fulfillmentOrder.updateMany({
                where: { parentOrderId: txRecord.orderId, status: OrderStatus.PENDING_PAYMENT },
                data: { status: OrderStatus.PLACED },
              });
            }

            await tx.financialLedger.create({
              data: {
                entryType: LedgerEntryType.ORDER_CAPTURE,
                direction: LedgerDirection.CREDIT,
                amount: fromPaise(txRecord.amountPaise),
                orderId: txRecord.orderId,
                referenceNumber: paymentEntity.id,
                notes: `Webhook captured (${eventId})`,
              },
            });
          });
        }
      } else if (event.event === 'payment.failed' && paymentEntity?.order_id) {
        const txRecord = await prisma.paymentTransaction.findUnique({
          where: { gatewayOrderId: paymentEntity.order_id },
          include: { order: true },
        });
        if (txRecord && txRecord.status === PaymentTransactionStatus.CREATED) {
          await this.handlePaymentFailure(txRecord.order.userId, {
            orderId: txRecord.orderId,
            razorpayOrderId: paymentEntity.order_id,
            failureCode: paymentEntity.error_code,
            failureDescription: paymentEntity.error_description,
          });
        }
      }

      await prisma.paymentWebhookEvent.update({
        where: { id: eventRecord.id },
        data: { processed: true, processedAt: new Date() },
      });

      return { duplicate: false, eventId, eventType: event.event };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return { duplicate: true, eventId, eventType: event.event };
      }
      throw err;
    }
  }

  static async issueRefund(
    orderId: string,
    actor: { id: string; role: string },
    input: { amountRupees?: number; reason: string }
  ) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        paymentTransactions: {
          where: { status: { in: [PaymentTransactionStatus.CAPTURED, PaymentTransactionStatus.PARTIAL_REFUND] } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        refunds: true,
      },
    });
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.paymentStatus !== PaymentState.PAID && order.paymentStatus !== PaymentState.PARTIAL_REFUND) {
      throw new BusinessRuleError('Refund can only be issued for PAID orders');
    }

    const totalOrderPaise = toPaise(Number(order.totalAmount));
    const alreadyRefundedPaise = order.refunds
      .filter((r) => r.status === RefundStatus.PROCESSED)
      .reduce((sum, r) => sum + r.amountPaise, 0);
    const maxRefundablePaise = totalOrderPaise - alreadyRefundedPaise;
    const requestedPaise = input.amountRupees ? toPaise(input.amountRupees) : maxRefundablePaise;

    if (requestedPaise <= 0 || requestedPaise > maxRefundablePaise) {
      throw new BusinessRuleError(
        `Invalid refund amount. Maximum refundable is ₹${fromPaise(maxRefundablePaise)}.`
      );
    }

    const txRecord = order.paymentTransactions[0];
    let gatewayRefundId = `rfnd_cod_${Date.now()}`;
    if (txRecord?.gatewayPaymentId) {
      const gwRefund = await RazorpayAdapter.createRefund({
        paymentId: txRecord.gatewayPaymentId,
        amountPaise: requestedPaise,
        notes: { orderId: order.id, reason: input.reason },
      });
      gatewayRefundId = gwRefund.id;
    }

    const isFullRefund = alreadyRefundedPaise + requestedPaise >= totalOrderPaise;
    const nextPayState = isFullRefund ? PaymentState.REFUNDED : PaymentState.PARTIAL_REFUND;

    const refund = await prisma.$transaction(async (tx) => {
      const createdRefund = await tx.refund.create({
        data: {
          paymentTransactionId: txRecord?.id ?? null,
          orderId: order.id,
          gatewayRefundId,
          amountPaise: requestedPaise,
          reason: input.reason,
          status: RefundStatus.PROCESSED,
          initiatedBy: actor.id,
          processedAt: new Date(),
        },
      });

      if (txRecord) {
        await tx.paymentTransaction.update({
          where: { id: txRecord.id },
          data: {
            status: isFullRefund
              ? PaymentTransactionStatus.REFUNDED
              : PaymentTransactionStatus.PARTIAL_REFUND,
          },
        });
      }

      if (isFullRefund) {
        if (order.status !== OrderStatus.REFUNDED) {
          if (order.status !== OrderStatus.REFUND_PENDING) {
            OrderLifecycleService.assertValidTransition(order.status, OrderStatus.REFUND_PENDING);
          }
          OrderLifecycleService.assertValidTransition(
            OrderStatus.REFUND_PENDING,
            OrderStatus.REFUNDED
          );

          const activeRes = await tx.inventoryReservation.findMany({
            where: { orderId: order.id, status: ReservationStatus.ACTIVE },
          });
          for (const res of activeRes) {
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
                  availableQuantity: { increment: res.quantity },
                  reservedQuantity: { decrement: res.quantity },
                },
              });
            }
            await tx.inventoryReservation.update({
              where: { id: res.id },
              data: { status: ReservationStatus.RELEASED },
            });
          }
        }
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: nextPayState,
          ...(isFullRefund ? { status: OrderStatus.REFUNDED } : {}),
        },
      });

      if (isFullRefund) {
        await tx.fulfillmentOrder.updateMany({
          where: { parentOrderId: order.id },
          data: { status: OrderStatus.REFUNDED },
        });
      }

      await tx.financialLedger.create({
        data: {
          entryType: LedgerEntryType.REFUND_DEBIT,
          direction: LedgerDirection.DEBIT,
          amount: roundCurrency(fromPaise(requestedPaise)),
          orderId: order.id,
          referenceNumber: gatewayRefundId,
          notes: `Refund issued: ${input.reason}`,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: order.id,
          fromStatus: order.status,
          toStatus: isFullRefund ? OrderStatus.REFUNDED : order.status,
          actorId: actor.id,
          actorRole: actor.role,
          notes: `Refund ₹${fromPaise(requestedPaise)} processed (${gatewayRefundId})`,
        },
      });

      return createdRefund;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'PAYMENT_REFUND_ISSUED',
      resourceType: 'refund',
      resourceId: refund.id,
      afterState: {
        orderId: order.id,
        amountRupees: fromPaise(requestedPaise),
        isFullRefund,
        gatewayRefundId,
      },
    });

    return refund;
  }
}
