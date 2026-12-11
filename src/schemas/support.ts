import { z } from 'zod';

export const createTicketSchema = z.object({
  customerId: z.string().uuid().optional(),
  orderId: z.string().uuid().optional(),
  orderNumber: z.string().trim().max(40).optional(),
  category: z.enum([
    'ORDER_ISSUE',
    'DELIVERY_DELAY',
    'MISSING_ITEM',
    'QUALITY_COMPLAINT',
    'PAYMENT_REFUND',
    'CANCELLATION',
    'ACCOUNT_KYC',
    'GENERAL',
  ]),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  subject: z.string().trim().min(4, 'Subject is required').max(200),
  description: z.string().trim().min(10, 'Describe the issue in at least 10 characters').max(2000),
});

export const ticketMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(2000),
  isInternalNote: z.boolean().optional().default(false),
});

export const assignTicketSchema = z.object({
  assignedToId: z.string().uuid(),
  notes: z.string().trim().max(400).optional(),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum([
    'OPEN',
    'IN_PROGRESS',
    'WAITING_CUSTOMER',
    'ESCALATED',
    'RESOLVED',
    'CLOSED',
  ]),
  satisfactionRating: z.number().int().min(1).max(5).optional(),
  notes: z.string().trim().max(400).optional(),
});

export const escalateTicketSchema = z.object({
  targetTeam: z.enum(['ADMIN_OPS', 'FINANCE_REFUNDS', 'WAREHOUSE_LEAD', 'ENGINEERING']),
  reason: z.string().trim().min(5, 'Escalation reason is required').max(600),
});

export const resolveEscalationSchema = z.object({
  resolutionNotes: z.string().trim().min(5, 'Resolution notes required').max(600),
});

export const ticketRefundSchema = z.object({
  amountPaise: z.number().int().positive('Refund amount must be positive').optional(),
  reason: z.string().trim().min(5).max(400),
});

export const notificationPrefsSchema = z.object({
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  smsEnabled: z.boolean().optional(),
  orderUpdates: z.boolean().optional(),
  promoOffers: z.boolean().optional(),
  supportUpdates: z.boolean().optional(),
});
