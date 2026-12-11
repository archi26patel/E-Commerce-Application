import { OrderStatus, type Prisma } from '@prisma/client';
import { BusinessRuleError } from '@/lib/errors';

export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  CART: [OrderStatus.PENDING_PAYMENT, OrderStatus.PLACED],
  PENDING_PAYMENT: [OrderStatus.PLACED, OrderStatus.PAYMENT_FAILED, OrderStatus.CANCELLED],
  PAYMENT_FAILED: [OrderStatus.PENDING_PAYMENT, OrderStatus.CANCELLED],
  PLACED: [
    OrderStatus.CONFIRMED,
    OrderStatus.PROCESSING,
    OrderStatus.PICKING,
    OrderStatus.CANCELLATION_REQUESTED,
    OrderStatus.CANCELLED,
    OrderStatus.REFUND_PENDING,
  ],
  CONFIRMED: [
    OrderStatus.PROCESSING,
    OrderStatus.PICKING,
    OrderStatus.CANCELLATION_REQUESTED,
    OrderStatus.CANCELLED,
    OrderStatus.REFUND_PENDING,
  ],
  PROCESSING: [
    OrderStatus.PICKING,
    OrderStatus.PACKED,
    OrderStatus.CANCELLATION_REQUESTED,
    OrderStatus.CANCELLED,
  ],
  PICKING: [OrderStatus.PACKED, OrderStatus.CANCELLATION_REQUESTED, OrderStatus.CANCELLED],
  PACKED: [
    OrderStatus.READY_FOR_PICKUP,
    OrderStatus.ASSIGNED_TO_DELIVERY,
    OrderStatus.CANCELLATION_REQUESTED,
    OrderStatus.CANCELLED,
  ],
  READY_FOR_PICKUP: [OrderStatus.ASSIGNED_TO_DELIVERY, OrderStatus.PICKED_UP, OrderStatus.CANCELLED],
  ASSIGNED_TO_DELIVERY: [
    OrderStatus.READY_FOR_PICKUP,
    OrderStatus.PICKED_UP,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.CANCELLED,
  ],
  PICKED_UP: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED],
  OUT_FOR_DELIVERY: [OrderStatus.DELIVERED, OrderStatus.CANCELLATION_REQUESTED],
  DELIVERED: [OrderStatus.RETURN_REQUESTED, OrderStatus.REPLACEMENT_REQUESTED, OrderStatus.REFUND_PENDING],
  CANCELLATION_REQUESTED: [OrderStatus.CANCELLED, OrderStatus.REFUND_PENDING],
  CANCELLED: [OrderStatus.REFUND_PENDING, OrderStatus.REFUNDED],
  RETURN_REQUESTED: [OrderStatus.RETURNED, OrderStatus.REFUND_PENDING, OrderStatus.DELIVERED],
  RETURNED: [OrderStatus.REFUND_PENDING, OrderStatus.REFUNDED],
  REFUND_PENDING: [OrderStatus.REFUNDED],
  REFUNDED: [],
  REPLACEMENT_REQUESTED: [OrderStatus.REPLACED, OrderStatus.DELIVERED],
  REPLACED: [],
};

export class OrderLifecycleService {
  static assertValidTransition(fromStatus: OrderStatus, toStatus: OrderStatus): void {
    if (fromStatus === toStatus) return;
    const allowed = VALID_ORDER_TRANSITIONS[fromStatus] ?? [];
    if (!allowed.includes(toStatus)) {
      throw new BusinessRuleError(
        `Invalid order status transition from ${fromStatus} to ${toStatus}`
      );
    }
  }

  static computeParentStatus(childStatuses: OrderStatus[]): OrderStatus {
    if (childStatuses.length === 0) return OrderStatus.PLACED;
    if (childStatuses.every((s) => s === OrderStatus.DELIVERED)) return OrderStatus.DELIVERED;
    if (childStatuses.every((s) => s === OrderStatus.CANCELLED)) return OrderStatus.CANCELLED;
    if (childStatuses.every((s) => s === OrderStatus.REFUNDED)) return OrderStatus.REFUNDED;
    if (childStatuses.some((s) => s === OrderStatus.REFUND_PENDING))
      return OrderStatus.REFUND_PENDING;
    if (childStatuses.some((s) => s === OrderStatus.RETURN_REQUESTED))
      return OrderStatus.RETURN_REQUESTED;
    if (childStatuses.some((s) => s === OrderStatus.REPLACEMENT_REQUESTED))
      return OrderStatus.REPLACEMENT_REQUESTED;
    if (childStatuses.some((s) => s === OrderStatus.OUT_FOR_DELIVERY))
      return OrderStatus.OUT_FOR_DELIVERY;
    if (childStatuses.some((s) => s === OrderStatus.PICKED_UP)) return OrderStatus.PICKED_UP;
    if (childStatuses.some((s) => s === OrderStatus.ASSIGNED_TO_DELIVERY))
      return OrderStatus.ASSIGNED_TO_DELIVERY;
    if (childStatuses.some((s) => s === OrderStatus.READY_FOR_PICKUP))
      return OrderStatus.READY_FOR_PICKUP;
    if (childStatuses.some((s) => s === OrderStatus.PACKED)) return OrderStatus.PACKED;
    if (childStatuses.some((s) => s === OrderStatus.PICKING)) return OrderStatus.PICKING;
    return childStatuses[0]!;
  }

  static async syncParentOrderStatus(tx: Prisma.TransactionClient, parentOrderId: string) {
    const children = await tx.fulfillmentOrder.findMany({
      where: { parentOrderId },
      select: { status: true },
    });
    const nextParentStatus = this.computeParentStatus(children.map((c) => c.status));
    return tx.order.update({
      where: { id: parentOrderId },
      data: { status: nextParentStatus },
    });
  }
}
