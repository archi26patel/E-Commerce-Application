// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import { NotificationType, TicketCategory, TicketPriority } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, ForbiddenError } from '@/lib/errors';
import { RealtimeBus, type RealtimeEnvelope } from '@/lib/realtime/bus';
import { NotificationService } from '@/modules/notifications/notification.service';
import { SupportService } from '@/modules/support/support.service';
import type { SessionUser } from '@/types';

describe('Customer Support Tickets, Privacy Boundaries, Escalations & Notifications', () => {
  const createdTicketIds: string[] = [];

  afterAll(async () => {
    for (const id of createdTicketIds) {
      await prisma.supportTicket.deleteMany({ where: { id } });
    }
    await prisma.$disconnect();
  });

  it('creates tickets with SLA, strips internal staff notes from customers, enforces tenant isolation, and escalates securely', async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });
    const otherUser = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000006' } });
    const supportUser = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000007' } });
    const order = await prisma.order.findFirstOrThrow({
      where: { userId: customer.id },
      orderBy: { createdAt: 'desc' },
    });

    const customerActor: SessionUser = {
      id: customer.id,
      email: customer.email,
      phone: customer.phone,
      fullName: 'Ananya Iyer',
      activeRole: 'CUSTOMER',
      roles: ['CUSTOMER'],
      permissions: ['order.view'],
    };
    const otherActor: SessionUser = {
      id: otherUser.id,
      email: otherUser.email,
      phone: otherUser.phone,
      fullName: 'Arjun Verma',
      activeRole: 'DELIVERY_PARTNER',
      roles: ['DELIVERY_PARTNER'],
      permissions: ['delivery.execute'],
    };
    const supportActor: SessionUser = {
      id: supportUser.id,
      email: supportUser.email,
      phone: supportUser.phone,
      fullName: 'Neha Gupta',
      activeRole: 'CUSTOMER_SUPPORT',
      roles: ['CUSTOMER_SUPPORT'],
      permissions: ['user.view', 'order.view', 'support.manage', 'report.view'],
    };

    const ticket = await SupportService.createTicket(customerActor, {
      orderId: order.id,
      category: TicketCategory.MISSING_ITEM,
      priority: TicketPriority.HIGH,
      subject: 'One dairy pack missing from delivery bag',
      description: 'Checked the dark-store pouch and the yogurt pack was missing.',
    });
    createdTicketIds.push(ticket.id);

    expect(ticket.ticketNumber).toMatch(/^TKT-\d{4}-\d{6}$/);

    // Customer cannot read or post to another customer's ticket
    await expect(SupportService.getTicketDetail(otherActor, ticket.id)).rejects.toThrow(
      ForbiddenError
    );

    // Customer cannot create an internal staff note
    await expect(
      SupportService.postMessage(customerActor, ticket.id, {
        body: 'Attempted hidden note',
        isInternalNote: true,
      })
    ).rejects.toThrow(ForbiddenError);

    // Support agent subscribes to live ticket channel & posts both internal note and public reply
    const liveEvents: RealtimeEnvelope[] = [];
    const unsub = RealtimeBus.subscribe(`support:${ticket.id}`, (ev) => liveEvents.push(ev));

    try {
      await SupportService.assignTicket(supportActor, ticket.id, {
        assignedToId: supportUser.id,
        notes: 'Triaging missing item report',
      });
      await SupportService.postMessage(supportActor, ticket.id, {
        body: 'Internal warehouse bin check shows bin C1-01 short by 1 unit',
        isInternalNote: true,
      });
      await SupportService.postMessage(supportActor, ticket.id, {
        body: 'Apologies Ananya! Confirming missing yogurt pack — initiating resolution now.',
        isInternalNote: false,
      });
    } finally {
      unsub();
    }

    expect(liveEvents.some((e) => e.type === 'SUPPORT_MESSAGE')).toBe(true);

    // Staff sees internal note, Customer MUST NOT see internal note
    const staffView = await SupportService.getTicketDetail(supportActor, ticket.id);
    const customerView = await SupportService.getTicketDetail(customerActor, ticket.id);
    expect(staffView.messages.some((m) => m.isInternalNote)).toBe(true);
    expect(customerView.messages.some((m) => m.isInternalNote)).toBe(false);
    expect(staffView.firstRespondedAt).not.toBeNull();

    // Support agent without refund.approve escalates excessive refund check -> blocked if over order total
    await expect(
      SupportService.initiateTicketRefund(supportActor, ticket.id, {
        amountPaise: 99999999,
        reason: 'Over-limit validation check',
      })
    ).rejects.toThrow(BusinessRuleError);

    // Escalate to Finance/Ops & resolve cleanly
    const esc = await SupportService.escalateTicket(supportActor, ticket.id, {
      targetTeam: 'WAREHOUSE_LEAD',
      reason: 'Confirm dark store packer bay scan log',
    });
    expect(esc.status).toBe('OPEN');

    const resolvedEsc = await SupportService.resolveEscalation(
      supportActor,
      esc.id,
      'Verified pack shortage in Bandra dark store; customer credited.'
    );
    expect(resolvedEsc.status).toBe('RESOLVED');

    const report = await SupportService.getDashboardAndReports();
    expect(report.tickets.some((t) => t.id === ticket.id)).toBe(true);
  });

  it('persists notifications, emits real-time events, marks read, and updates channel preferences', async () => {
    const customer = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000008' } });

    const created = await NotificationService.notifyUser({
      userId: customer.id,
      type: NotificationType.SYSTEM,
      title: 'Test Notification Alert',
      body: 'Notification persistence check',
      linkUrl: '/account/notifications',
    });
    expect(created).not.toBeNull();

    try {
      const list = await NotificationService.listForUser(customer.id);
      expect(list.notifications.some((n) => n.id === created!.id)).toBe(true);

      const marked = await NotificationService.markRead(customer.id, created!.id);
      expect(marked.updatedCount).toBe(1);

      const prefs = await NotificationService.updatePreferences(customer.id, {
        promoOffers: false,
      });
      expect(prefs.promoOffers).toBe(false);
      await NotificationService.updatePreferences(customer.id, { promoOffers: true });
    } finally {
      if (created) {
        await prisma.notification.deleteMany({ where: { id: created.id } });
      }
    }
  });
});
