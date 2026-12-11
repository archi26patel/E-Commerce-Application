import {
  NotificationType,
  OrderStatus,
  PaymentState,
  PostOrderRequestStatus,
  Prisma,
  TicketCategory,
  TicketMessageSenderRole,
  TicketPriority,
  TicketStatus,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
} from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';
import { NotificationService } from '@/modules/notifications/notification.service';
import { PaymentService } from '@/modules/payments/payment.service';
import { RealtimeBus } from '@/lib/realtime/bus';
import { fromPaise, roundCurrency, toPaise } from '@/utils/format';
import type { SessionUser } from '@/types';

const SLA_HOURS_BY_PRIORITY: Record<TicketPriority, number> = {
  URGENT: 1,
  HIGH: 4,
  MEDIUM: 12,
  LOW: 24,
};

function isSupportStaff(actor: SessionUser): boolean {
  return (
    actor.roles.includes('CUSTOMER_SUPPORT') ||
    actor.roles.includes('ADMIN') ||
    actor.roles.includes('SUPER_ADMIN')
  );
}

function resolveSenderRole(actor: SessionUser): TicketMessageSenderRole {
  if (actor.roles.includes('SUPER_ADMIN') || actor.roles.includes('ADMIN')) {
    return TicketMessageSenderRole.ADMIN;
  }
  if (actor.roles.includes('CUSTOMER_SUPPORT')) {
    return TicketMessageSenderRole.SUPPORT;
  }
  if (actor.roles.includes('SELLER')) {
    return TicketMessageSenderRole.SELLER;
  }
  if (actor.roles.includes('DELIVERY_PARTNER')) {
    return TicketMessageSenderRole.DELIVERY_PARTNER;
  }
  return TicketMessageSenderRole.CUSTOMER;
}

export class SupportService {
  static async listSupportAgents() {
    const users = await prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        userRoles: {
          some: {
            role: { code: { in: ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'] } },
          },
        },
      },
      select: {
        id: true,
        email: true,
        phone: true,
        profile: { select: { fullName: true } },
        userRoles: { include: { role: { select: { code: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return users.map((u) => ({
      id: u.id,
      fullName: u.profile?.fullName ?? u.email ?? u.phone,
      email: u.email,
      roleCodes: u.userRoles.map((ur) => ur.role.code),
    }));
  }

  static async createTicket(
    actor: SessionUser,
    input: {
      customerId?: string;
      orderId?: string;
      orderNumber?: string;
      category: TicketCategory;
      priority?: TicketPriority;
      subject: string;
      description: string;
    }
  ) {
    const staff = isSupportStaff(actor);
    const customerId = staff && input.customerId ? input.customerId : actor.id;

    let resolvedOrderId = input.orderId ?? null;
    if (!resolvedOrderId && input.orderNumber) {
      const orderByNum = await prisma.order.findUnique({
        where: { orderNumber: input.orderNumber.trim() },
        select: { id: true, userId: true },
      });
      if (!orderByNum) {
        throw new NotFoundError(`Order ${input.orderNumber} not found`);
      }
      if (!staff && orderByNum.userId !== customerId) {
        throw new ForbiddenError('Cannot link another user’s order to your ticket');
      }
      resolvedOrderId = orderByNum.id;
    } else if (resolvedOrderId) {
      const order = await prisma.order.findUnique({
        where: { id: resolvedOrderId },
        select: { id: true, userId: true },
      });
      if (!order) {
        throw new NotFoundError('Referenced order not found');
      }
      if (!staff && order.userId !== customerId) {
        throw new ForbiddenError('Cannot link another user’s order to your ticket');
      }
    }

    const priority = input.priority ?? TicketPriority.MEDIUM;
    const slaDueAt = new Date(Date.now() + SLA_HOURS_BY_PRIORITY[priority] * 60 * 60 * 1000);
    const senderRole = resolveSenderRole(actor);

    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(928175)`);
      const year = new Date().getFullYear();
      const seriesPrefix = `TKT-${year}-`;
      const existing = await tx.supportTicket.findMany({
        where: { ticketNumber: { startsWith: seriesPrefix } },
        select: { ticketNumber: true },
      });
      const maxSeq = existing.reduce((max, row) => {
        const suffix = Number.parseInt(row.ticketNumber.slice(seriesPrefix.length), 10);
        return Number.isFinite(suffix) && suffix > max ? suffix : max;
      }, 0);
      const ticketNumber = `${seriesPrefix}${String(maxSeq + 1).padStart(6, '0')}`;

      return tx.supportTicket.create({
        data: {
          ticketNumber,
          customerId,
          orderId: resolvedOrderId,
          category: input.category,
          priority,
          status: TicketStatus.OPEN,
          subject: input.subject.trim(),
          description: input.description.trim(),
          assignedToId: staff ? actor.id : null,
          slaDueAt,
          messages: {
            create: {
              senderId: actor.id,
              senderRole,
              body: input.description.trim(),
              isInternalNote: false,
            },
          },
          ...(staff
            ? {
                assignments: {
                  create: {
                    assignedToId: actor.id,
                    assignedById: actor.id,
                    notes: 'Auto-assigned to creating support agent',
                  },
                },
              }
            : {}),
        },
        include: {
          customer: { select: { id: true, phone: true, email: true, profile: { select: { fullName: true } } } },
          order: { select: { id: true, orderNumber: true, totalAmount: true, status: true } },
        },
      });
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.activeRole,
      action: 'SUPPORT_TICKET_CREATED',
      resourceType: 'support_ticket',
      resourceId: created.id,
      afterState: { ticketNumber: created.ticketNumber, category: created.category, priority },
    });

    await NotificationService.notifyUser({
      userId: customerId,
      type: NotificationType.SUPPORT,
      title: `Support Ticket ${created.ticketNumber} Created`,
      body: `We received "${created.subject}" and will respond before SLA.`,
      linkUrl: `/account/support/${created.id}`,
      metadata: { ticketId: created.id, ticketNumber: created.ticketNumber },
    });

    RealtimeBus.publish('support:queue', 'SUPPORT_MESSAGE', {
      ticketId: created.id,
      ticketNumber: created.ticketNumber,
      event: 'TICKET_CREATED',
      priority: created.priority,
    });

    return created;
  }

  static async listTickets(
    actor: SessionUser,
    filters: {
      status?: string;
      priority?: string;
      category?: string;
      assigned?: 'me' | 'unassigned' | 'all';
      q?: string;
      limit?: number;
    } = {}
  ) {
    const staff = isSupportStaff(actor);
    const where: Prisma.SupportTicketWhereInput = {};

    if (!staff) {
      where.customerId = actor.id;
    } else if (filters.assigned === 'me') {
      where.assignedToId = actor.id;
    } else if (filters.assigned === 'unassigned') {
      where.assignedToId = null;
    }

    if (filters.status && filters.status !== 'ALL') {
      if (filters.status === 'ACTIVE') {
        where.status = {
          in: [
            TicketStatus.OPEN,
            TicketStatus.IN_PROGRESS,
            TicketStatus.WAITING_CUSTOMER,
            TicketStatus.ESCALATED,
          ],
        };
      } else if (filters.status === 'HISTORY') {
        where.status = { in: [TicketStatus.RESOLVED, TicketStatus.CLOSED] };
      } else {
        where.status = filters.status as TicketStatus;
      }
    }

    if (filters.priority && filters.priority !== 'ALL') {
      where.priority = filters.priority as TicketPriority;
    }
    if (filters.category && filters.category !== 'ALL') {
      where.category = filters.category as TicketCategory;
    }
    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { ticketNumber: { contains: q, mode: 'insensitive' } },
        { subject: { contains: q, mode: 'insensitive' } },
        { customer: { phone: { contains: q } } },
        { order: { orderNumber: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      take: filters.limit ?? 100,
      include: {
        customer: {
          select: {
            id: true,
            phone: true,
            email: true,
            profile: { select: { fullName: true } },
          },
        },
        assignedTo: {
          select: {
            id: true,
            profile: { select: { fullName: true } },
          },
        },
        order: {
          select: {
            id: true,
            orderNumber: true,
            totalAmount: true,
            status: true,
            paymentMethod: true,
            paymentStatus: true,
          },
        },
        _count: { select: { messages: true, escalations: true } },
      },
    });

    const now = Date.now();
    return tickets.map((t) => ({
      id: t.id,
      ticketNumber: t.ticketNumber,
      subject: t.subject,
      category: t.category,
      priority: t.priority,
      status: t.status,
      slaDueAt: t.slaDueAt.toISOString(),
      slaBreached:
        t.slaDueAt.getTime() < now &&
        !['RESOLVED', 'CLOSED'].includes(t.status),
      firstRespondedAt: t.firstRespondedAt?.toISOString() ?? null,
      resolvedAt: t.resolvedAt?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
      customerName: t.customer.profile?.fullName ?? t.customer.phone,
      assignedToName: t.assignedTo?.profile?.fullName ?? 'Unassigned',
      orderNumber: t.order?.orderNumber ?? null,
      customer: {
        id: t.customer.id,
        fullName: t.customer.profile?.fullName ?? t.customer.phone,
        phone: t.customer.phone,
      },
      assignedTo: t.assignedTo
        ? {
            id: t.assignedTo.id,
            fullName: t.assignedTo.profile?.fullName ?? 'Support Agent',
          }
        : null,
      order: t.order
        ? {
            id: t.order.id,
            orderNumber: t.order.orderNumber,
            totalAmount: Number(t.order.totalAmount),
            status: t.order.status,
            paymentMethod: t.order.paymentMethod,
            paymentStatus: t.order.paymentStatus,
          }
        : null,
      messageCount: t._count.messages,
      escalationCount: t._count.escalations,
    }));
  }

  static async getTicketDetail(actor: SessionUser, ticketId: string) {
    const staff = isSupportStaff(actor);
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        customer: {
          select: {
            id: true,
            phone: true,
            email: true,
            profile: { select: { fullName: true } },
          },
        },
        assignedTo: {
          select: { id: true, email: true, profile: { select: { fullName: true } } },
        },
        order: {
          include: {
            fulfillmentOrders: {
              include: {
                warehouse: { select: { id: true, name: true, code: true } },
                seller: { select: { id: true, storeName: true } },
              },
            },
            paymentTransactions: {
              orderBy: { createdAt: 'desc' },
              take: 3,
              select: {
                id: true,
                gatewayOrderId: true,
                gatewayPaymentId: true,
                amountPaise: true,
                status: true,
                methodDetail: true,
                createdAt: true,
              },
            },
            refunds: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                amountPaise: true,
                reason: true,
                status: true,
                createdAt: true,
              },
            },
          },
        },
        messages: {
          // Strict privacy rule: never return internal staff notes to non-staff
          ...(staff ? {} : { where: { isInternalNote: false } }),
          orderBy: { createdAt: 'asc' },
          include: {
            sender: {
              select: { id: true, profile: { select: { fullName: true } } },
            },
          },
        },
        assignments: {
          orderBy: { assignedAt: 'desc' },
          include: {
            assignedTo: { select: { id: true, profile: { select: { fullName: true } } } },
          },
        },
        escalations: {
          orderBy: { createdAt: 'desc' },
          include: {
            escalatedBy: { select: { id: true, profile: { select: { fullName: true } } } },
          },
        },
      },
    });

    if (!ticket) {
      throw new NotFoundError('Support ticket not found');
    }
    if (!staff && ticket.customerId !== actor.id) {
      throw new ForbiddenError('You do not have permission to view this support ticket');
    }

    const totalOrderPaise = ticket.order ? toPaise(Number(ticket.order.totalAmount)) : 0;
    const refundedPaise = ticket.order
      ? ticket.order.refunds
          .filter((r) => r.status === 'PROCESSED')
          .reduce((sum, r) => sum + r.amountPaise, 0)
      : 0;

    return {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      subject: ticket.subject,
      description: ticket.description,
      slaDueAt: ticket.slaDueAt.toISOString(),
      slaBreached:
        ticket.slaDueAt.getTime() < Date.now() &&
        !['RESOLVED', 'CLOSED'].includes(ticket.status),
      firstRespondedAt: ticket.firstRespondedAt?.toISOString() ?? null,
      resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
      closedAt: ticket.closedAt?.toISOString() ?? null,
      satisfactionRating: ticket.satisfactionRating,
      createdAt: ticket.createdAt.toISOString(),
      customer: {
        id: ticket.customer.id,
        fullName: ticket.customer.profile?.fullName ?? ticket.customer.phone,
        phone: ticket.customer.phone,
        email: ticket.customer.email,
      },
      assignedTo: ticket.assignedTo
        ? {
            id: ticket.assignedTo.id,
            fullName: ticket.assignedTo.profile?.fullName ?? ticket.assignedTo.email ?? 'Agent',
          }
        : null,
      order: ticket.order
        ? {
            id: ticket.order.id,
            orderNumber: ticket.order.orderNumber,
            status: ticket.order.status,
            paymentMethod: ticket.order.paymentMethod,
            paymentStatus: ticket.order.paymentStatus,
            totalAmount: Number(ticket.order.totalAmount),
            refundableRupees: fromPaise(Math.max(0, totalOrderPaise - refundedPaise)),
            placedAt: ticket.order.placedAt.toISOString(),
            fulfillmentOrders: ticket.order.fulfillmentOrders.map((fo) => ({
              id: fo.id,
              childOrderNumber: fo.childOrderNumber,
              status: fo.status,
              warehouseName: fo.warehouse.name,
              sellerName: fo.seller.storeName,
              totalAmount: Number(fo.totalAmount),
            })),
            refunds: ticket.order.refunds.map((r) => ({
              id: r.id,
              amountRupees: fromPaise(r.amountPaise),
              reason: r.reason,
              status: r.status,
              createdAt: r.createdAt.toISOString(),
            })),
          }
        : null,
      messages: ticket.messages.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        senderName: m.sender.profile?.fullName ?? m.senderRole,
        senderRole: m.senderRole,
        body: m.body,
        isInternalNote: m.isInternalNote,
        createdAt: m.createdAt.toISOString(),
      })),
      assignments: staff
        ? ticket.assignments.map((a) => ({
            id: a.id,
            assignedToName: a.assignedTo.profile?.fullName ?? 'Agent',
            notes: a.notes,
            assignedAt: a.assignedAt.toISOString(),
          }))
        : [],
      escalations: ticket.escalations.map((e) => ({
        id: e.id,
        targetTeam: e.targetTeam,
        reason: e.reason,
        status: e.status,
        resolutionNotes: e.resolutionNotes,
        escalatedByName: e.escalatedBy.profile?.fullName ?? 'Agent',
        createdAt: e.createdAt.toISOString(),
        resolvedAt: e.resolvedAt?.toISOString() ?? null,
      })),
    };
  }

  static async postMessage(
    actor: SessionUser,
    ticketId: string,
    input: { body: string; isInternalNote?: boolean }
  ) {
    const staff = isSupportStaff(actor);
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: ticketId },
      select: { id: true, ticketNumber: true, customerId: true, assignedToId: true, status: true, firstRespondedAt: true },
    });
    if (!ticket) {
      throw new NotFoundError('Support ticket not found');
    }
    if (!staff && ticket.customerId !== actor.id) {
      throw new ForbiddenError('Unauthorized ticket reply');
    }
    if (input.isInternalNote && !staff) {
      throw new ForbiddenError('Customers cannot create internal staff notes');
    }

    const senderRole = resolveSenderRole(actor);
    const isInternal = Boolean(input.isInternalNote && staff);

    const createdMsg = await prisma.$transaction(async (tx) => {
      const msg = await tx.supportTicketMessage.create({
        data: {
          ticketId: ticket.id,
          senderId: actor.id,
          senderRole,
          body: input.body.trim(),
          isInternalNote: isInternal,
        },
        include: {
          sender: { select: { id: true, profile: { select: { fullName: true } } } },
        },
      });

      const updateData: Prisma.SupportTicketUpdateInput = {};
      if (staff && !isInternal && !ticket.firstRespondedAt) {
        updateData.firstRespondedAt = new Date();
      }
      if (staff && !isInternal && ticket.status === TicketStatus.OPEN) {
        updateData.status = TicketStatus.WAITING_CUSTOMER;
      } else if (!staff && ['WAITING_CUSTOMER', 'RESOLVED'].includes(ticket.status)) {
        updateData.status = TicketStatus.IN_PROGRESS;
      }
      if (Object.keys(updateData).length > 0) {
        await tx.supportTicket.update({ where: { id: ticket.id }, data: updateData });
      }

      return msg;
    });

    RealtimeBus.publish(`support:${ticket.id}`, 'SUPPORT_MESSAGE', {
      ticketId: ticket.id,
      messageId: createdMsg.id,
      senderRole: createdMsg.senderRole,
      isInternalNote: isInternal,
    });

    if (staff && !isInternal && ticket.customerId !== actor.id) {
      await NotificationService.notifyUser({
        userId: ticket.customerId,
        type: NotificationType.SUPPORT,
        title: `New Reply on ${ticket.ticketNumber}`,
        body: input.body.trim().slice(0, 140),
        linkUrl: `/account/support/${ticket.id}`,
      });
    } else if (!staff && ticket.assignedToId) {
      await NotificationService.notifyUser({
        userId: ticket.assignedToId,
        type: NotificationType.SUPPORT,
        title: `Customer Replied on ${ticket.ticketNumber}`,
        body: input.body.trim().slice(0, 140),
        linkUrl: `/support/tickets/${ticket.id}`,
      });
    }

    return createdMsg;
  }

  static async assignTicket(
    actor: SessionUser,
    ticketId: string,
    input: { assignedToId: string; notes?: string }
  ) {
    const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      throw new NotFoundError('Support ticket not found');
    }

    const assignee = await prisma.user.findUnique({
      where: { id: input.assignedToId },
      include: { userRoles: { include: { role: true } }, profile: true },
    });
    if (
      !assignee ||
      !assignee.userRoles.some((ur) =>
        ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'].includes(ur.role.code)
      )
    ) {
      throw new BusinessRuleError('Assignee must be an active support or admin user');
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.supportTicketAssignment.create({
        data: {
          ticketId,
          assignedToId: input.assignedToId,
          assignedById: actor.id,
          notes: input.notes ?? null,
        },
      });
      return tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          assignedToId: input.assignedToId,
          status: ticket.status === TicketStatus.OPEN ? TicketStatus.IN_PROGRESS : ticket.status,
        },
      });
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.activeRole,
      action: 'SUPPORT_TICKET_ASSIGNED',
      resourceType: 'support_ticket',
      resourceId: ticketId,
      beforeState: { assignedToId: ticket.assignedToId },
      afterState: { assignedToId: input.assignedToId },
    });

    await NotificationService.notifyUser({
      userId: input.assignedToId,
      type: NotificationType.SUPPORT,
      title: `Ticket ${ticket.ticketNumber} Assigned to You`,
      body: ticket.subject,
      linkUrl: `/support/tickets/${ticketId}`,
    });

    return updated;
  }

  static async updateTicketStatus(
    actor: SessionUser,
    ticketId: string,
    input: { status: TicketStatus; satisfactionRating?: number; notes?: string }
  ) {
    const staff = isSupportStaff(actor);
    const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      throw new NotFoundError('Support ticket not found');
    }
    if (!staff && ticket.customerId !== actor.id) {
      throw new ForbiddenError('Unauthorized status change');
    }
    if (!staff && !['CLOSED', 'OPEN'].includes(input.status)) {
      throw new ForbiddenError('Customers may only close or reopen their own tickets');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.supportTicket.update({
        where: { id: ticketId },
        data: {
          status: input.status,
          ...(input.status === TicketStatus.RESOLVED ? { resolvedAt: new Date() } : {}),
          ...(input.status === TicketStatus.CLOSED ? { closedAt: new Date() } : {}),
          ...(input.satisfactionRating ? { satisfactionRating: input.satisfactionRating } : {}),
        },
      });

      if (input.notes?.trim()) {
        await tx.supportTicketMessage.create({
          data: {
            ticketId,
            senderId: actor.id,
            senderRole: resolveSenderRole(actor),
            body: `[Status -> ${input.status}] ${input.notes.trim()}`,
            isInternalNote: staff,
          },
        });
      }

      return next;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.activeRole,
      action: 'SUPPORT_TICKET_STATUS_UPDATED',
      resourceType: 'support_ticket',
      resourceId: ticketId,
      beforeState: { status: ticket.status },
      afterState: { status: updated.status },
    });

    if (staff && ticket.customerId !== actor.id) {
      await NotificationService.notifyUser({
        userId: ticket.customerId,
        type: NotificationType.SUPPORT,
        title: `Ticket ${ticket.ticketNumber} Marked ${updated.status}`,
        body: `Your ticket status was updated to ${updated.status}.`,
        linkUrl: `/account/support/${ticketId}`,
      });
    }

    return updated;
  }

  static async escalateTicket(
    actor: SessionUser,
    ticketId: string,
    input: { targetTeam: string; reason: string }
  ) {
    const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      throw new NotFoundError('Support ticket not found');
    }

    const escalation = await prisma.$transaction(async (tx) => {
      const esc = await tx.supportTicketEscalation.create({
        data: {
          ticketId,
          escalatedById: actor.id,
          targetTeam: input.targetTeam,
          reason: input.reason.trim(),
          status: 'OPEN',
        },
      });
      await tx.supportTicket.update({
        where: { id: ticketId },
        data: { status: TicketStatus.ESCALATED },
      });
      await tx.supportTicketMessage.create({
        data: {
          ticketId,
          senderId: actor.id,
          senderRole: resolveSenderRole(actor),
          body: `Escalated to ${input.targetTeam}: ${input.reason.trim()}`,
          isInternalNote: true,
        },
      });
      return esc;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.activeRole,
      action: 'SUPPORT_TICKET_ESCALATED',
      resourceType: 'support_ticket_escalation',
      resourceId: escalation.id,
      afterState: { targetTeam: input.targetTeam, reason: input.reason },
    });

    RealtimeBus.publish('admin:feed', 'NOTIFICATION_RECEIVED', {
      type: 'ESCALATION',
      ticketNumber: ticket.ticketNumber,
      targetTeam: input.targetTeam,
    });

    return escalation;
  }

  static async resolveEscalation(
    actor: SessionUser,
    escalationId: string,
    resolutionNotes: string
  ) {
    const esc = await prisma.supportTicketEscalation.findUnique({
      where: { id: escalationId },
      include: { ticket: true },
    });
    if (!esc) {
      throw new NotFoundError('Escalation record not found');
    }
    if (esc.status === 'RESOLVED') {
      throw new BusinessRuleError('Escalation already resolved');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextEsc = await tx.supportTicketEscalation.update({
        where: { id: escalationId },
        data: {
          status: 'RESOLVED',
          resolutionNotes: resolutionNotes.trim(),
          resolvedAt: new Date(),
        },
      });
      await tx.supportTicket.update({
        where: { id: esc.ticketId },
        data: { status: TicketStatus.IN_PROGRESS },
      });
      await tx.supportTicketMessage.create({
        data: {
          ticketId: esc.ticketId,
          senderId: actor.id,
          senderRole: resolveSenderRole(actor),
          body: `Escalation resolved (${esc.targetTeam}): ${resolutionNotes.trim()}`,
          isInternalNote: true,
        },
      });
      return nextEsc;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.activeRole,
      action: 'SUPPORT_ESCALATION_RESOLVED',
      resourceType: 'support_ticket_escalation',
      resourceId: escalationId,
      afterState: { status: 'RESOLVED', resolutionNotes },
    });

    return updated;
  }

  static async initiateTicketRefund(
    actor: SessionUser,
    ticketId: string,
    input: { amountPaise?: number; reason: string }
  ) {
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        order: {
          include: { refunds: true },
        },
      },
    });
    if (!ticket) {
      throw new NotFoundError('Support ticket not found');
    }
    if (!ticket.order) {
      throw new BusinessRuleError('This support ticket is not linked to an order');
    }
    if (
      ticket.order.paymentStatus !== PaymentState.PAID &&
      ticket.order.paymentStatus !== PaymentState.PARTIAL_REFUND
    ) {
      throw new BusinessRuleError('Order is not in PAID / PARTIAL_REFUND state');
    }

    const totalPaise = toPaise(Number(ticket.order.totalAmount));
    const refundedPaise = ticket.order.refunds
      .filter((r) => r.status === 'PROCESSED')
      .reduce((sum, r) => sum + r.amountPaise, 0);
    const maxRefundable = totalPaise - refundedPaise;
    const requestedPaise = input.amountPaise ?? maxRefundable;
    if (requestedPaise <= 0 || requestedPaise > maxRefundable) {
      throw new BusinessRuleError(
        `Requested refund exceeds refundable balance of ₹${fromPaise(maxRefundable)}`
      );
    }

    // If caller holds refund.approve (Admin/Super Admin), process refund immediately;
    // Otherwise create structured escalation to FINANCE_REFUNDS per RBAC policy.
    if (actor.permissions.includes('refund.approve')) {
      const refund = await PaymentService.issueRefund(
        ticket.order.id,
        { id: actor.id, role: actor.activeRole },
        { amountRupees: fromPaise(requestedPaise), reason: input.reason }
      );

      await prisma.supportTicketMessage.create({
        data: {
          ticketId,
          senderId: actor.id,
          senderRole: resolveSenderRole(actor),
          body: `Refund of ₹${fromPaise(requestedPaise)} processed (Ref: ${refund.id}). Reason: ${input.reason}`,
          isInternalNote: false,
        },
      });

      await NotificationService.notifyUser({
        userId: ticket.customerId,
        type: NotificationType.PAYMENT,
        title: `Refund Processed for ${ticket.order.orderNumber}`,
        body: `₹${fromPaise(requestedPaise)} refund initiated via original payment mode.`,
        linkUrl: `/account/orders/${ticket.order.id}`,
      });

      return { mode: 'EXECUTED' as const, refund };
    }

    const esc = await this.escalateTicket(actor, ticketId, {
      targetTeam: 'FINANCE_REFUNDS',
      reason: `Refund Approval Requested for ₹${fromPaise(requestedPaise)} on ${ticket.order.orderNumber}: ${input.reason}`,
    });

    return { mode: 'ESCALATED_FOR_APPROVAL' as const, escalation: esc };
  }

  static async decideCancellation(
    actor: SessionUser,
    cancellationId: string,
    decision: 'APPROVED' | 'REJECTED',
    notes?: string
  ) {
    const cancelReq = await prisma.orderCancellation.findUnique({
      where: { id: cancellationId },
      include: { parentOrder: true },
    });
    if (!cancelReq) {
      throw new NotFoundError('Cancellation request not found');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.orderCancellation.update({
        where: { id: cancellationId },
        data: {
          status:
            decision === 'APPROVED'
              ? PostOrderRequestStatus.APPROVED
              : PostOrderRequestStatus.REJECTED,
        },
      });

      if (decision === 'APPROVED' && cancelReq.parentOrder.status !== OrderStatus.CANCELLED) {
        const nextStatus =
          cancelReq.parentOrder.paymentStatus === PaymentState.PAID
            ? OrderStatus.REFUND_PENDING
            : OrderStatus.CANCELLED;
        await tx.order.update({
          where: { id: cancelReq.parentOrderId },
          data: { status: nextStatus },
        });
        await tx.fulfillmentOrder.updateMany({
          where: { parentOrderId: cancelReq.parentOrderId },
          data: { status: nextStatus },
        });
      }

      return next;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.activeRole,
      action: `SUPPORT_CANCELLATION_${decision}`,
      resourceType: 'order_cancellation',
      resourceId: cancellationId,
      afterState: { decision, notes },
    });

    await NotificationService.notifyUser({
      userId: cancelReq.parentOrder.userId,
      type: NotificationType.ORDER,
      title: `Cancellation ${decision} for ${cancelReq.parentOrder.orderNumber}`,
      body: notes ?? `Support updated your cancellation request to ${decision}.`,
      linkUrl: `/account/orders/${cancelReq.parentOrderId}`,
    });

    return updated;
  }

  static async getDashboardAndReports() {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const [
      tickets,
      escalations,
      cancellations,
      refundTickets,
      agents,
    ] = await Promise.all([
      prisma.supportTicket.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          customer: { select: { id: true, phone: true, profile: { select: { fullName: true } } } },
          assignedTo: { select: { id: true, profile: { select: { fullName: true } } } },
          order: { select: { id: true, orderNumber: true, totalAmount: true, paymentStatus: true } },
        },
      }),
      prisma.supportTicketEscalation.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          ticket: { select: { id: true, ticketNumber: true, subject: true, priority: true } },
          escalatedBy: { select: { profile: { select: { fullName: true } } } },
        },
      }),
      prisma.orderCancellation.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          parentOrder: {
            select: {
              id: true,
              orderNumber: true,
              totalAmount: true,
              status: true,
              paymentStatus: true,
              user: { select: { phone: true, profile: { select: { fullName: true } } } },
            },
          },
        },
      }),
      prisma.refund.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          order: { select: { id: true, orderNumber: true, totalAmount: true, status: true } },
        },
      }),
      this.listSupportAgents(),
    ]);

    const openTickets = tickets.filter((t) =>
      ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'ESCALATED'].includes(t.status)
    );
    const slaBreached = openTickets.filter((t) => t.slaDueAt.getTime() < now.getTime());
    const resolvedToday = tickets.filter(
      (t) => t.resolvedAt && t.resolvedAt.getTime() >= startOfToday.getTime()
    );

    const responded = tickets.filter((t) => t.firstRespondedAt);
    const avgFirstResponseMins =
      responded.length > 0
        ? Math.round(
            responded.reduce(
              (sum, t) =>
                sum + (t.firstRespondedAt!.getTime() - t.createdAt.getTime()) / 60000,
              0
            ) / responded.length
          )
        : 0;

    const resolvedAll = tickets.filter((t) => t.resolvedAt);
    const avgMttrHours =
      resolvedAll.length > 0
        ? roundCurrency(
            resolvedAll.reduce(
              (sum, t) => sum + (t.resolvedAt!.getTime() - t.createdAt.getTime()) / 3600000,
              0
            ) / resolvedAll.length
          )
        : 0;

    const categoryMap = new Map<string, number>();
    for (const t of tickets) {
      categoryMap.set(t.category, (categoryMap.get(t.category) ?? 0) + 1);
    }

    const agentWorkload = agents.map((a) => {
      const assigned = tickets.filter((t) => t.assignedToId === a.id);
      const resolved = assigned.filter((t) => ['RESOLVED', 'CLOSED'].includes(t.status));
      return {
        agentId: a.id,
        fullName: a.fullName,
        totalAssigned: assigned.length,
        activeCount: assigned.length - resolved.length,
        resolvedCount: resolved.length,
      };
    });

    return {
      kpis: {
        openTicketsCount: openTickets.length,
        slaAtRiskCount: slaBreached.length,
        avgFirstResponseMins,
        resolvedTodayCount: resolvedToday.length,
        avgMttrHours,
        openEscalationsCount: escalations.filter((e) => e.status === 'OPEN').length,
      },
      categoryBreakdown: Array.from(categoryMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      agentWorkload,
      tickets: tickets.map((t) => ({
        id: t.id,
        ticketNumber: t.ticketNumber,
        subject: t.subject,
        category: t.category,
        priority: t.priority,
        status: t.status,
        slaDueAt: t.slaDueAt.toISOString(),
        slaBreached:
          t.slaDueAt.getTime() < now.getTime() &&
          !['RESOLVED', 'CLOSED'].includes(t.status),
        customerName: t.customer.profile?.fullName ?? t.customer.phone,
        assignedToName: t.assignedTo?.profile?.fullName ?? 'Unassigned',
        orderNumber: t.order?.orderNumber ?? null,
        createdAt: t.createdAt.toISOString(),
      })),
      escalations: escalations.map((e) => ({
        id: e.id,
        ticketId: e.ticketId,
        ticketNumber: e.ticket.ticketNumber,
        subject: e.ticket.subject,
        priority: e.ticket.priority,
        targetTeam: e.targetTeam,
        reason: e.reason,
        status: e.status,
        resolutionNotes: e.resolutionNotes,
        escalatedByName: e.escalatedBy.profile?.fullName ?? 'Agent',
        createdAt: e.createdAt.toISOString(),
      })),
      cancellations: cancellations.map((c) => ({
        id: c.id,
        orderId: c.parentOrderId,
        orderNumber: c.parentOrder.orderNumber,
        customerName: c.parentOrder.user.profile?.fullName ?? c.parentOrder.user.phone,
        orderAmount: Number(c.parentOrder.totalAmount),
        reason: c.reason,
        status: c.status,
        refundInitiated: c.refundInitiated,
        createdAt: c.createdAt.toISOString(),
      })),
      refunds: refundTickets.map((r) => ({
        id: r.id,
        orderId: r.orderId,
        orderNumber: r.order.orderNumber,
        amountRupees: fromPaise(r.amountPaise),
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  static async getCustomerOverview(customerId: string) {
    const user = await prisma.user.findUnique({
      where: { id: customerId },
      select: {
        id: true,
        phone: true,
        email: true,
        status: true,
        createdAt: true,
        profile: { select: { fullName: true } },
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 15,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            paymentMethod: true,
            paymentStatus: true,
            totalAmount: true,
            placedAt: true,
          },
        },
        ticketsRaised: {
          orderBy: { createdAt: 'desc' },
          take: 15,
          select: {
            id: true,
            ticketNumber: true,
            subject: true,
            status: true,
            priority: true,
            createdAt: true,
          },
        },
      },
    });
    if (!user) {
      throw new NotFoundError('Customer not found');
    }
    return user;
  }

  static async getOrderOverview(orderId: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, phone: true, email: true, profile: { select: { fullName: true } } } },
        address: true,
        items: true,
        fulfillmentOrders: {
          include: {
            warehouse: { select: { id: true, code: true, name: true } },
            seller: { select: { id: true, storeName: true } },
          },
        },
        paymentTransactions: {
          select: {
            id: true,
            gatewayOrderId: true,
            gatewayPaymentId: true,
            amountPaise: true,
            status: true,
            methodDetail: true,
            createdAt: true,
          },
        },
        refunds: true,
        supportTickets: {
          select: { id: true, ticketNumber: true, subject: true, status: true, priority: true },
        },
      },
    });
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    return order;
  }
}
