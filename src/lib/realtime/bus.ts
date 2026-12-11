import { EventEmitter } from 'events';
import { prisma } from '@/lib/prisma';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import type { SessionUser } from '@/types';

export type RealtimeEventType =
  | 'ORDER_STATUS_UPDATED'
  | 'DELIVERY_STATUS_UPDATED'
  | 'DELIVERY_LOCATION_UPDATED'
  | 'INVENTORY_UPDATED'
  | 'NOTIFICATION_RECEIVED'
  | 'SUPPORT_MESSAGE';

export interface RealtimeEnvelope {
  id: string;
  channel: string;
  type: RealtimeEventType;
  payload: Record<string, unknown>;
  emittedAt: string;
}

const globalForRealtime = globalThis as unknown as {
  quickoraRealtimeEmitter?: EventEmitter;
};

const emitter =
  globalForRealtime.quickoraRealtimeEmitter ??
  (() => {
    const ev = new EventEmitter();
    ev.setMaxListeners(0);
    return ev;
  })();

if (process.env.NODE_ENV !== 'production') {
  globalForRealtime.quickoraRealtimeEmitter = emitter;
}

export class RealtimeBus {
  static publish(
    channel: string,
    type: RealtimeEventType,
    payload: Record<string, unknown>
  ): RealtimeEnvelope {
    const envelope: RealtimeEnvelope = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      channel,
      type,
      payload,
      emittedAt: new Date().toISOString(),
    };
    emitter.emit(channel, envelope);
    return envelope;
  }

  static subscribe(channel: string, handler: (event: RealtimeEnvelope) => void): () => void {
    emitter.on(channel, handler);
    return () => {
      emitter.off(channel, handler);
    };
  }

  static async authorizeSubscription(actor: SessionUser, channel: string): Promise<void> {
    const parts = channel.split(':');
    const prefix = parts[0];
    const targetId = parts[1];

    if (!prefix || !targetId) {
      throw new ValidationError('Invalid realtime channel format');
    }

    const isAdmin = actor.roles.includes('SUPER_ADMIN') || actor.roles.includes('ADMIN');
    if (isAdmin) return;

    if (prefix === 'admin' && targetId === 'feed') {
      throw new ForbiddenError('Unauthorized realtime channel: admin:feed');
    }

    if (prefix === 'support' && targetId === 'queue') {
      if (!actor.roles.includes('CUSTOMER_SUPPORT')) {
        throw new ForbiddenError('Support staff role required for support:queue');
      }
      return;
    }

    if (prefix === 'user') {
      if (targetId !== actor.id) {
        throw new ForbiddenError('Cannot subscribe to another user notification channel');
      }
      return;
    }

    if (prefix === 'order') {
      const order = await prisma.order.findUnique({
        where: { id: targetId },
        select: {
          userId: true,
          fulfillmentOrders: {
            select: {
              warehouseId: true,
              seller: { select: { userId: true } },
              deliveryAssignments: {
                select: { partner: { select: { userId: true } } },
              },
            },
          },
        },
      });
      if (!order) {
        throw new ForbiddenError('Order channel access denied');
      }
      const isBuyer = order.userId === actor.id;
      const isSeller = order.fulfillmentOrders.some((f) => f.seller.userId === actor.id);
      const isAssignedRider = order.fulfillmentOrders.some((f) =>
        f.deliveryAssignments.some((a) => a.partner.userId === actor.id)
      );
      const isSupport = actor.roles.includes('CUSTOMER_SUPPORT');
      if (isBuyer || isSeller || isAssignedRider || isSupport) {
        return;
      }
      throw new ForbiddenError('You are not authorized to listen to this order stream');
    }

    if (prefix === 'warehouse') {
      const staff = await prisma.warehouseStaff.findUnique({
        where: { warehouseId_userId: { warehouseId: targetId, userId: actor.id } },
      });
      if (!staff || !staff.isActive) {
        throw new ForbiddenError('Not assigned to this warehouse channel');
      }
      return;
    }

    if (prefix === 'delivery') {
      const partner = await prisma.deliveryPartner.findUnique({
        where: { id: targetId },
        select: { userId: true },
      });
      if (!partner || partner.userId !== actor.id) {
        throw new ForbiddenError('Cannot subscribe to another delivery partner stream');
      }
      return;
    }

    if (prefix === 'support') {
      if (actor.roles.includes('CUSTOMER_SUPPORT')) return;
      const ticket = await prisma.supportTicket.findUnique({
        where: { id: targetId },
        select: { customerId: true },
      });
      if (ticket && ticket.customerId === actor.id) return;
      throw new ForbiddenError('Support ticket subscription unauthorized');
    }

    throw new ForbiddenError('Unknown realtime channel scope');
  }
}
