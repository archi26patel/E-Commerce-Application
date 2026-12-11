import {
  CommissionRuleType,
  DiscountType,
  OrderStatus,
  PaymentState,
  SettlementStatus,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { BusinessRuleError, ConflictError, NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';
import { roundCurrency } from '@/utils/format';

export interface GstConfigData {
  platformLegalName: string;
  platformGstin: string;
  platformStateCode: string;
  invoicePrefix: string;
  defaultGstRate: number;
  commissionGstRate: number;
}

const DEFAULT_GST_CONFIG: GstConfigData = {
  platformLegalName: 'Quickora Commerce Pvt Ltd',
  platformGstin: '27AAACQ1234F1Z5',
  platformStateCode: '27',
  invoicePrefix: 'QK-INV',
  defaultGstRate: 5,
  commissionGstRate: 18,
};

export class AdminFinanceService {
  static async listPaymentsAndRefunds() {
    const orders = await prisma.order.findMany({
      orderBy: { placedAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, phone: true, profile: { select: { fullName: true } } } },
        fulfillmentOrders: {
          select: { id: true, childOrderNumber: true, status: true, totalAmount: true },
        },
      },
    });

    const mapped = orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.user.profile?.fullName ?? 'Customer',
      customerPhone: o.user.phone,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      orderStatus: o.status,
      subtotalAmount: Number(o.subtotalAmount),
      discountAmount: Number(o.discountAmount),
      deliveryFee: Number(o.deliveryFee),
      handlingFee: Number(o.handlingFee),
      taxAmount: Number(o.taxAmount),
      totalAmount: Number(o.totalAmount),
      placedAt: o.placedAt.toISOString(),
      childOrders: o.fulfillmentOrders.map((fo) => ({
        ...fo,
        totalAmount: Number(fo.totalAmount),
      })),
    }));

    const refundQueue = mapped.filter((o) =>
      ['REFUND_PENDING', 'RETURN_REQUESTED', 'CANCELLATION_REQUESTED', 'REFUNDED'].includes(
        o.orderStatus
      )
    );

    return { transactions: mapped, refundQueue };
  }

  static async processRefundDecision(
    orderId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: { action: 'APPROVE_REFUND' | 'REJECT_REFUND'; remarks: string }
  ) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    const beforeState = { status: order.status, paymentStatus: order.paymentStatus };
    const nextOrderStatus =
      input.action === 'APPROVE_REFUND' ? OrderStatus.REFUNDED : OrderStatus.DELIVERED;
    const nextPaymentStatus =
      input.action === 'APPROVE_REFUND' ? PaymentState.REFUNDED : order.paymentStatus;

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.order.update({
        where: { id: orderId },
        data: { status: nextOrderStatus, paymentStatus: nextPaymentStatus },
      });
      await tx.fulfillmentOrder.updateMany({
        where: { parentOrderId: orderId },
        data: { status: nextOrderStatus },
      });
      await tx.orderStatusHistory.create({
        data: {
          parentOrderId: orderId,
          fromStatus: order.status,
          toStatus: nextOrderStatus,
          actorId: actor.id,
          actorRole: actor.role,
          notes: `Admin refund decision (${input.action}): ${input.remarks}`,
        },
      });
      return next;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action:
        input.action === 'APPROVE_REFUND' ? 'ORDER_REFUND_APPROVED' : 'ORDER_REFUND_REJECTED',
      resourceType: 'order',
      resourceId: orderId,
      beforeState,
      afterState: {
        status: updated.status,
        paymentStatus: updated.paymentStatus,
        remarks: input.remarks,
      },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }

  static async listCoupons() {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    return coupons.map((c) => ({
      ...c,
      discountValue: Number(c.discountValue),
      maxDiscountAmount: c.maxDiscountAmount ? Number(c.maxDiscountAmount) : null,
      minOrderAmount: Number(c.minOrderAmount),
      startsAt: c.startsAt.toISOString(),
      endsAt: c.endsAt.toISOString(),
      createdAt: c.createdAt.toISOString(),
    }));
  }

  static async createCoupon(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: {
      code: string;
      title: string;
      description?: string | null;
      discountType: DiscountType;
      discountValue: number;
      maxDiscountAmount?: number | null;
      minOrderAmount: number;
      usageLimitTotal?: number | null;
      usageLimitPerUser: number;
      startsAt: Date;
      endsAt: Date;
      isActive: boolean;
    }
  ) {
    const existing = await prisma.coupon.findUnique({ where: { code: input.code } });
    if (existing) {
      throw new ConflictError(`Coupon code "${input.code}" already exists`);
    }

    const created = await prisma.coupon.create({
      data: {
        code: input.code,
        title: input.title,
        description: input.description ?? null,
        discountType: input.discountType,
        discountValue: input.discountValue,
        maxDiscountAmount: input.maxDiscountAmount ?? null,
        minOrderAmount: input.minOrderAmount,
        usageLimitTotal: input.usageLimitTotal ?? null,
        usageLimitPerUser: input.usageLimitPerUser,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        isActive: input.isActive,
      },
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'COUPON_CREATED',
      resourceType: 'coupon',
      resourceId: created.id,
      afterState: { code: created.code, discountType: created.discountType },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return created;
  }

  static async updateCoupon(
    couponId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: Partial<{
      title: string;
      description: string | null;
      discountValue: number;
      maxDiscountAmount: number | null;
      minOrderAmount: number;
      isActive: boolean;
      startsAt: Date;
      endsAt: Date;
    }>
  ) {
    const existing = await prisma.coupon.findUnique({ where: { id: couponId } });
    if (!existing) {
      throw new NotFoundError('Coupon not found');
    }

    const updated = await prisma.coupon.update({
      where: { id: couponId },
      data: input,
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'COUPON_UPDATED',
      resourceType: 'coupon',
      resourceId: couponId,
      beforeState: { code: existing.code, isActive: existing.isActive },
      afterState: { code: updated.code, isActive: updated.isActive },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }

  static async listCommissionRules() {
    const [rules, sellers, categories] = await Promise.all([
      prisma.sellerCommissionRule.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          seller: { select: { id: true, sellerCode: true, storeName: true } },
          category: { select: { id: true, name: true, slug: true } },
        },
      }),
      prisma.seller.findMany({
        orderBy: { storeName: 'asc' },
        select: { id: true, sellerCode: true, storeName: true },
      }),
      prisma.category.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      }),
    ]);

    return {
      rules: rules.map((r) => ({
        ...r,
        percentageRate: Number(r.percentageRate),
        fixedFee: Number(r.fixedFee),
        scope: r.sellerId && r.categoryId
          ? 'SELLER_CATEGORY'
          : r.sellerId
            ? 'SELLER_SPECIFIC'
            : r.categoryId
              ? 'CATEGORY_DEFAULT'
              : 'GLOBAL_DEFAULT',
        createdAt: r.createdAt.toISOString(),
      })),
      sellers,
      categories,
    };
  }

  static async createCommissionRule(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: {
      sellerId?: string | null;
      categoryId?: string | null;
      ruleType: CommissionRuleType;
      percentageRate: number;
      fixedFee: number;
      isActive: boolean;
    }
  ) {
    const created = await prisma.sellerCommissionRule.create({
      data: {
        sellerId: input.sellerId || null,
        categoryId: input.categoryId || null,
        ruleType: input.ruleType,
        percentageRate: input.percentageRate,
        fixedFee: input.fixedFee,
        isActive: input.isActive,
      },
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'COMMISSION_RULE_CREATED',
      resourceType: 'seller_commission_rule',
      resourceId: created.id,
      afterState: {
        sellerId: created.sellerId,
        categoryId: created.categoryId,
        percentageRate: Number(created.percentageRate),
        fixedFee: Number(created.fixedFee),
      },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return created;
  }

  static async toggleCommissionRule(
    ruleId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    isActive: boolean
  ) {
    const existing = await prisma.sellerCommissionRule.findUnique({ where: { id: ruleId } });
    if (!existing) {
      throw new NotFoundError('Commission rule not found');
    }
    const updated = await prisma.sellerCommissionRule.update({
      where: { id: ruleId },
      data: { isActive },
    });
    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'COMMISSION_RULE_TOGGLED',
      resourceType: 'seller_commission_rule',
      resourceId: ruleId,
      beforeState: { isActive: existing.isActive },
      afterState: { isActive: updated.isActive },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });
    return updated;
  }

  static async listSettlements() {
    const [settlements, accruedSummary, payouts] = await Promise.all([
      prisma.sellerSettlement.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          seller: { select: { id: true, sellerCode: true, storeName: true } },
          _count: { select: { commissions: true } },
          payouts: true,
        },
      }),
      prisma.sellerCommission.groupBy({
        by: ['sellerId'],
        where: { settlementId: null, status: 'ACCRUED' },
        _sum: { grossAmount: true, netSellerPayable: true, commissionAmount: true },
        _count: { id: true },
      }),
      prisma.sellerPayout.findMany({
        orderBy: { paidAt: 'desc' },
        take: 50,
        include: { seller: { select: { storeName: true, sellerCode: true } } },
      }),
    ]);

    return {
      settlements: settlements.map((s) => ({
        ...s,
        grossTotal: Number(s.grossTotal),
        commissionTotal: Number(s.commissionTotal),
        deductionsTotal: Number(s.deductionsTotal),
        netPayout: Number(s.netPayout),
        commissionCount: s._count.commissions,
        periodStart: s.periodStart.toISOString(),
        periodEnd: s.periodEnd.toISOString(),
        createdAt: s.createdAt.toISOString(),
      })),
      pendingAccruals: accruedSummary.map((g) => ({
        sellerId: g.sellerId,
        count: g._count.id,
        grossAmount: Number(g._sum.grossAmount ?? 0),
        commissionAmount: Number(g._sum.commissionAmount ?? 0),
        netPayable: Number(g._sum.netSellerPayable ?? 0),
      })),
      payouts: payouts.map((p) => ({
        ...p,
        amount: Number(p.amount),
        paidAt: p.paidAt.toISOString(),
      })),
    };
  }

  static async generateSettlements(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    sellerId?: string
  ) {
    const accrued = await prisma.sellerCommission.findMany({
      where: {
        settlementId: null,
        status: 'ACCRUED',
        ...(sellerId ? { sellerId } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    if (accrued.length === 0) {
      throw new BusinessRuleError('No unsettled accrued seller commissions found');
    }

    const bySeller = new Map<string, typeof accrued>();
    for (const row of accrued) {
      const list = bySeller.get(row.sellerId) ?? [];
      list.push(row);
      bySeller.set(row.sellerId, list);
    }

    const createdSettlements = await prisma.$transaction(async (tx) => {
      const results = [];
      let idx = 1;
      for (const [sId, rows] of bySeller.entries()) {
        const grossTotal = roundCurrency(rows.reduce((sum, r) => sum + Number(r.grossAmount), 0));
        const commissionTotal = roundCurrency(
          rows.reduce((sum, r) => sum + Number(r.commissionAmount) + Number(r.gstOnCommission), 0)
        );
        const netPayout = roundCurrency(
          rows.reduce((sum, r) => sum + Number(r.netSellerPayable), 0)
        );
        const settlementNumber = `SET-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}-${idx++}`;

        const settlement = await tx.sellerSettlement.create({
          data: {
            settlementNumber,
            sellerId: sId,
            periodStart: rows[0]!.createdAt,
            periodEnd: rows[rows.length - 1]!.createdAt,
            grossTotal,
            commissionTotal,
            deductionsTotal: 0,
            netPayout,
            status: SettlementStatus.DRAFT,
          },
        });

        await tx.sellerCommission.updateMany({
          where: { id: { in: rows.map((r) => r.id) } },
          data: { settlementId: settlement.id, status: 'IN_SETTLEMENT' },
        });

        results.push(settlement);
      }
      return results;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'SELLER_SETTLEMENTS_GENERATED',
      resourceType: 'seller_settlement',
      afterState: { count: createdSettlements.length, sellerId: sellerId ?? 'ALL' },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return createdSettlements;
  }

  static async updateSettlementStatus(
    settlementId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: { status: 'PROCESSING' | 'PAID' | 'FAILED'; utrNumber?: string }
  ) {
    const settlement = await prisma.sellerSettlement.findUnique({ where: { id: settlementId } });
    if (!settlement) {
      throw new NotFoundError('Settlement batch not found');
    }
    if (settlement.status === SettlementStatus.PAID) {
      throw new BusinessRuleError('Settlement is already marked PAID');
    }
    if (input.status === 'PAID' && !input.utrNumber) {
      throw new BusinessRuleError('UTR reference number is required to mark settlement PAID');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.sellerSettlement.update({
        where: { id: settlementId },
        data: {
          status: input.status as SettlementStatus,
          approvedBy: actor.id,
        },
      });

      if (input.status === 'PAID') {
        const primaryBank = await tx.sellerBankAccount.findFirst({
          where: { sellerId: settlement.sellerId, isPrimary: true },
        });

        await tx.sellerPayout.create({
          data: {
            settlementId: settlement.id,
            sellerId: settlement.sellerId,
            amount: settlement.netPayout,
            utrNumber: input.utrNumber,
            bankAccountMasked: primaryBank?.accountNumberMasked ?? 'XXXXXXXX0000',
            status: 'SUCCESS',
          },
        });

        await tx.sellerCommission.updateMany({
          where: { settlementId: settlement.id },
          data: { status: 'SETTLED' },
        });
      }

      return next;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: `SETTLEMENT_MARKED_${input.status}`,
      resourceType: 'seller_settlement',
      resourceId: settlementId,
      beforeState: { status: settlement.status },
      afterState: { status: updated.status, utrNumber: input.utrNumber ?? null },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }

  static async getGstConfig(): Promise<GstConfigData> {
    const rows = await prisma.systemSetting.findMany({ where: { category: 'TAX' } });
    if (rows.length === 0) return DEFAULT_GST_CONFIG;

    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      platformLegalName:
        (map.get('tax.platform_legal_name') as string | undefined) ??
        DEFAULT_GST_CONFIG.platformLegalName,
      platformGstin:
        (map.get('tax.platform_gstin') as string | undefined) ?? DEFAULT_GST_CONFIG.platformGstin,
      platformStateCode:
        (map.get('tax.platform_state_code') as string | undefined) ??
        DEFAULT_GST_CONFIG.platformStateCode,
      invoicePrefix:
        (map.get('tax.invoice_prefix') as string | undefined) ?? DEFAULT_GST_CONFIG.invoicePrefix,
      defaultGstRate: Number(
        map.get('tax.default_gst_rate') ?? DEFAULT_GST_CONFIG.defaultGstRate
      ),
      commissionGstRate: Number(
        map.get('tax.commission_gst_rate') ?? DEFAULT_GST_CONFIG.commissionGstRate
      ),
    };
  }

  static async updateGstConfig(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: GstConfigData
  ) {
    const entries: Array<{ key: string; value: string | number; description: string }> = [
      { key: 'tax.platform_legal_name', value: input.platformLegalName, description: 'Legal entity name on tax invoices' },
      { key: 'tax.platform_gstin', value: input.platformGstin, description: 'Platform GSTIN' },
      { key: 'tax.platform_state_code', value: input.platformStateCode, description: 'Home state code for CGST/SGST vs IGST' },
      { key: 'tax.invoice_prefix', value: input.invoicePrefix, description: 'Sequential GST invoice prefix' },
      { key: 'tax.default_gst_rate', value: input.defaultGstRate, description: 'Fallback GST slab %' },
      { key: 'tax.commission_gst_rate', value: input.commissionGstRate, description: 'GST % on marketplace commission' },
    ];

    await prisma.$transaction(
      entries.map((e) =>
        prisma.systemSetting.upsert({
          where: { key: e.key },
          update: { value: e.value, category: 'TAX', description: e.description, updatedBy: actor.id },
          create: { key: e.key, value: e.value, category: 'TAX', description: e.description, updatedBy: actor.id },
        })
      )
    );

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'GST_CONFIGURATION_UPDATED',
      resourceType: 'system_setting',
      afterState: { ...input },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return input;
  }
}
