import { OrderStatus, PaymentTransactionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { roundCurrency } from '@/utils/format';

export type AnalyticsDomain =
  | 'overview'
  | 'sales'
  | 'revenue'
  | 'sellers'
  | 'customers'
  | 'delivery'
  | 'inventory'
  | 'payments';

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
}

export class AnalyticsService {
  static async getExecutiveAnalytics(days = 30) {
    const safeDays = Math.min(365, Math.max(1, Number(days) || 30));
    const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
    const soonDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [
      orders,
      orderItems,
      commissions,
      invoices,
      ledgerEntries,
      refunds,
      paymentTxs,
      sellers,
      customers,
      deliveries,
      partners,
      warehouses,
      inventories,
      expiringBatches,
      movements,
    ] = await Promise.all([
      prisma.order.findMany({
        where: { placedAt: { gte: since } },
        select: {
          id: true,
          orderNumber: true,
          userId: true,
          status: true,
          paymentMethod: true,
          paymentStatus: true,
          totalAmount: true,
          taxAmount: true,
          placedAt: true,
        },
        orderBy: { placedAt: 'desc' },
      }),
      prisma.orderItem.findMany({
        where: { parentOrder: { placedAt: { gte: since }, status: { not: OrderStatus.CANCELLED } } },
        select: {
          sku: true,
          productName: true,
          quantity: true,
          lineTotal: true,
          variant: {
            select: {
              product: { select: { category: { select: { name: true } } } },
            },
          },
        },
      }),
      prisma.sellerCommission.findMany({
        where: { createdAt: { gte: since } },
        select: {
          sellerId: true,
          grossAmount: true,
          commissionAmount: true,
          gstOnCommission: true,
          netSellerPayable: true,
          status: true,
        },
      }),
      prisma.invoice.findMany({
        where: { issuedAt: { gte: since } },
        select: {
          subtotalTaxable: true,
          cgstTotal: true,
          sgstTotal: true,
          igstTotal: true,
          grandTotal: true,
        },
      }),
      prisma.financialLedger.findMany({
        where: { createdAt: { gte: since } },
        select: { entryType: true, direction: true, amount: true },
      }),
      prisma.refund.findMany({
        where: { createdAt: { gte: since } },
        select: { amountPaise: true, status: true },
      }),
      prisma.paymentTransaction.findMany({
        where: { createdAt: { gte: since } },
        select: { status: true, methodDetail: true, amountPaise: true, order: { select: { paymentMethod: true } } },
      }),
      prisma.seller.findMany({
        select: {
          id: true,
          sellerCode: true,
          storeName: true,
          status: true,
          fulfillmentOrders: {
            where: { createdAt: { gte: since } },
            select: { id: true, status: true, totalAmount: true },
          },
          commissions: {
            where: { createdAt: { gte: since } },
            select: { commissionAmount: true, netSellerPayable: true },
          },
        },
      }),
      prisma.user.findMany({
        where: { userRoles: { some: { role: { code: 'CUSTOMER' } } } },
        select: {
          id: true,
          phone: true,
          profile: { select: { fullName: true } },
          orders: {
            where: { status: { not: OrderStatus.CANCELLED } },
            select: { totalAmount: true, placedAt: true },
          },
        },
      }),
      prisma.deliveryAssignment.findMany({
        where: { createdAt: { gte: since } },
        select: {
          id: true,
          partnerId: true,
          status: true,
          payoutAmount: true,
          acceptedAt: true,
          deliveredAt: true,
        },
      }),
      prisma.deliveryPartner.findMany({
        select: {
          id: true,
          partnerCode: true,
          isOnline: true,
          isAvailable: true,
          completedDeliveries: true,
          totalEarnings: true,
          ratingAvg: true,
          user: { select: { profile: { select: { fullName: true } } } },
        },
      }),
      prisma.warehouse.findMany({
        select: {
          id: true,
          code: true,
          name: true,
          city: true,
          status: true,
          fulfillmentOrders: {
            where: { createdAt: { gte: since } },
            select: { id: true, status: true, totalAmount: true },
          },
        },
      }),
      prisma.warehouseInventory.findMany({
        select: {
          warehouseId: true,
          totalQuantity: true,
          availableQuantity: true,
          reservedQuantity: true,
          damagedQuantity: true,
          expiredQuantity: true,
          reorderLevel: true,
          variant: { select: { sellingPrice: true } },
        },
      }),
      prisma.stockBatch.count({
        where: {
          quantityRemaining: { gt: 0 },
          isExpiredWriteOff: false,
          expiryDate: { lte: soonDate },
        },
      }),
      prisma.inventoryMovement.groupBy({
        by: ['movementType'],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
      }),
    ]);

    // 1. Sales Analytics
    const activeOrders = orders.filter((o) => o.status !== OrderStatus.CANCELLED);
    const deliveredOrders = orders.filter((o) => o.status === OrderStatus.DELIVERED);
    const totalGmv = roundCurrency(
      activeOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0)
    );
    const deliveredGmv = roundCurrency(
      deliveredOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0)
    );
    const aov =
      activeOrders.length > 0 ? roundCurrency(totalGmv / activeOrders.length) : 0;

    const statusFunnelMap = new Map<string, number>();
    for (const o of orders) {
      statusFunnelMap.set(o.status, (statusFunnelMap.get(o.status) ?? 0) + 1);
    }

    const skuAgg = new Map<string, { sku: string; productName: string; units: number; revenue: number }>();
    const categoryRevenueMap = new Map<string, number>();
    for (const item of orderItems) {
      const prev = skuAgg.get(item.sku) ?? {
        sku: item.sku,
        productName: item.productName,
        units: 0,
        revenue: 0,
      };
      prev.units += item.quantity;
      prev.revenue = roundCurrency(prev.revenue + Number(item.lineTotal));
      skuAgg.set(item.sku, prev);

      const catName = item.variant.product.category?.name ?? 'Uncategorized';
      categoryRevenueMap.set(
        catName,
        roundCurrency((categoryRevenueMap.get(catName) ?? 0) + Number(item.lineTotal))
      );
    }

    // 2. Revenue & GST Analytics
    const commissionEarned = roundCurrency(
      commissions.reduce((sum, c) => sum + Number(c.commissionAmount), 0)
    );
    const commissionGst = roundCurrency(
      commissions.reduce((sum, c) => sum + Number(c.gstOnCommission), 0)
    );
    const sellerPayable = roundCurrency(
      commissions.reduce((sum, c) => sum + Number(c.netSellerPayable), 0)
    );
    const cgstCollected = roundCurrency(invoices.reduce((s, i) => s + Number(i.cgstTotal), 0));
    const sgstCollected = roundCurrency(invoices.reduce((s, i) => s + Number(i.sgstTotal), 0));
    const igstCollected = roundCurrency(invoices.reduce((s, i) => s + Number(i.igstTotal), 0));
    const totalTaxCollected = roundCurrency(cgstCollected + sgstCollected + igstCollected);
    const totalRefundsRupees = roundCurrency(
      refunds.reduce((s, r) => s + r.amountPaise / 100, 0)
    );
    const takeRatePct =
      totalGmv > 0 ? roundCurrency((commissionEarned / totalGmv) * 100) : 0;

    const ledgerByType = new Map<string, { entryType: string; credit: number; debit: number }>();
    for (const l of ledgerEntries) {
      const row = ledgerByType.get(l.entryType) ?? { entryType: l.entryType, credit: 0, debit: 0 };
      if (l.direction === 'CREDIT') row.credit = roundCurrency(row.credit + Number(l.amount));
      else row.debit = roundCurrency(row.debit + Number(l.amount));
      ledgerByType.set(l.entryType, row);
    }

    // 3. Seller Performance
    const sellerPerformance = sellers
      .map((s) => {
        const gmv = roundCurrency(
          s.fulfillmentOrders
            .filter((fo) => fo.status !== OrderStatus.CANCELLED)
            .reduce((sum, fo) => sum + Number(fo.totalAmount), 0)
        );
        const delivered = s.fulfillmentOrders.filter(
          (fo) => fo.status === OrderStatus.DELIVERED
        ).length;
        const comm = roundCurrency(
          s.commissions.reduce((sum, c) => sum + Number(c.commissionAmount), 0)
        );
        const payable = roundCurrency(
          s.commissions.reduce((sum, c) => sum + Number(c.netSellerPayable), 0)
        );
        return {
          sellerId: s.id,
          sellerCode: s.sellerCode,
          storeName: s.storeName,
          status: s.status,
          consignmentCount: s.fulfillmentOrders.length,
          deliveredCount: delivered,
          fulfillmentRatePct:
            s.fulfillmentOrders.length > 0
              ? roundCurrency((delivered / s.fulfillmentOrders.length) * 100)
              : 0,
          gmv,
          commissionPaid: comm,
          netPayable: payable,
        };
      })
      .sort((a, b) => b.gmv - a.gmv);

    // 4. Customer Cohort & LTV
    const orderingCustomers = customers.filter((c) => c.orders.length > 0);
    const repeatBuyers = customers.filter((c) => c.orders.length >= 2);
    const topCustomers = customers
      .map((c) => ({
        customerId: c.id,
        fullName: c.profile?.fullName ?? c.phone,
        phone: c.phone,
        orderCount: c.orders.length,
        lifetimeSpend: roundCurrency(
          c.orders.reduce((sum, o) => sum + Number(o.totalAmount), 0)
        ),
      }))
      .sort((a, b) => b.lifetimeSpend - a.lifetimeSpend)
      .slice(0, 15);

    // 5. Delivery SLA & Fleet Analytics
    const completedDeliveries = deliveries.filter((d) => d.status === 'DELIVERED');
    const timedDeliveries = completedDeliveries.filter((d) => d.acceptedAt && d.deliveredAt);
    const avgDeliveryMinutes =
      timedDeliveries.length > 0
        ? Math.round(
            timedDeliveries.reduce(
              (sum, d) =>
                sum + (d.deliveredAt!.getTime() - d.acceptedAt!.getTime()) / 60000,
              0
            ) / timedDeliveries.length
          )
        : 0;
    const deliveryCompletionRatePct =
      deliveries.length > 0
        ? roundCurrency((completedDeliveries.length / deliveries.length) * 100)
        : 0;

    // 6. Warehouse & Inventory Shrinkage Analytics
    const warehouseAnalytics = warehouses.map((w) => {
      const whInv = inventories.filter((i) => i.warehouseId === w.id);
      const avail = whInv.reduce((s, i) => s + i.availableQuantity, 0);
      const reserved = whInv.reduce((s, i) => s + i.reservedQuantity, 0);
      const damaged = whInv.reduce((s, i) => s + i.damagedQuantity, 0);
      const expired = whInv.reduce((s, i) => s + i.expiredQuantity, 0);
      const lowStock = whInv.filter((i) => i.availableQuantity <= i.reorderLevel).length;
      const stockValue = roundCurrency(
        whInv.reduce((s, i) => s + i.availableQuantity * Number(i.variant.sellingPrice), 0)
      );
      return {
        warehouseId: w.id,
        code: w.code,
        name: w.name,
        city: w.city,
        status: w.status,
        orderCount: w.fulfillmentOrders.length,
        availableUnits: avail,
        reservedUnits: reserved,
        damagedUnits: damaged,
        expiredUnits: expired,
        lowStockSkus: lowStock,
        stockValue,
      };
    });

    // 7. Payment Mix & Capture Success
    const paymentMethodMap = new Map<
      string,
      { method: string; orderCount: number; totalAmount: number }
    >();
    for (const o of activeOrders) {
      const m = paymentMethodMap.get(o.paymentMethod) ?? {
        method: o.paymentMethod,
        orderCount: 0,
        totalAmount: 0,
      };
      m.orderCount += 1;
      m.totalAmount = roundCurrency(m.totalAmount + Number(o.totalAmount));
      paymentMethodMap.set(o.paymentMethod, m);
    }

    const capturedOnline = paymentTxs.filter(
      (t) =>
        t.status === PaymentTransactionStatus.CAPTURED ||
        t.status === PaymentTransactionStatus.REFUNDED ||
        t.status === PaymentTransactionStatus.PARTIAL_REFUND
    ).length;
    const failedOnline = paymentTxs.filter(
      (t) => t.status === PaymentTransactionStatus.FAILED
    ).length;
    const onlineSuccessRatePct =
      paymentTxs.length > 0 ? roundCurrency((capturedOnline / paymentTxs.length) * 100) : 100;

    return {
      windowDays: safeDays,
      generatedAt: new Date().toISOString(),
      sales: {
        totalOrders: orders.length,
        activeOrders: activeOrders.length,
        deliveredOrders: deliveredOrders.length,
        cancelledOrders: orders.filter((o) => o.status === OrderStatus.CANCELLED).length,
        totalGmv,
        deliveredGmv,
        aov,
        statusFunnel: Array.from(statusFunnelMap.entries()).map(([status, count]) => ({
          status,
          count,
        })),
        topProducts: Array.from(skuAgg.values())
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 12),
        categoryBreakdown: Array.from(categoryRevenueMap.entries())
          .map(([category, revenue]) => ({ category, revenue }))
          .sort((a, b) => b.revenue - a.revenue),
      },
      revenue: {
        commissionEarned,
        commissionGst,
        sellerPayable,
        cgstCollected,
        sgstCollected,
        igstCollected,
        totalTaxCollected,
        totalRefundsRupees,
        takeRatePct,
        ledgerSummary: Array.from(ledgerByType.values()),
      },
      sellers: sellerPerformance,
      customers: {
        totalCustomers: customers.length,
        orderingCustomers: orderingCustomers.length,
        repeatBuyers: repeatBuyers.length,
        repeatRatePct:
          orderingCustomers.length > 0
            ? roundCurrency((repeatBuyers.length / orderingCustomers.length) * 100)
            : 0,
        topCustomers,
      },
      delivery: {
        totalAssignments: deliveries.length,
        completedCount: completedDeliveries.length,
        completionRatePct: deliveryCompletionRatePct,
        avgDeliveryMinutes,
        onlinePartnersCount: partners.filter((p) => p.isOnline).length,
        totalPartnersCount: partners.length,
        totalRiderPayouts: roundCurrency(
          completedDeliveries.reduce((s, d) => s + Number(d.payoutAmount), 0)
        ),
        partners: partners.map((p) => ({
          partnerCode: p.partnerCode,
          fullName: p.user.profile?.fullName ?? p.partnerCode,
          isOnline: p.isOnline,
          completedDeliveries: p.completedDeliveries,
          totalEarnings: Number(p.totalEarnings),
          ratingAvg: Number(p.ratingAvg),
        })),
      },
      inventory: {
        totalAvailableUnits: warehouseAnalytics.reduce((s, w) => s + w.availableUnits, 0),
        totalReservedUnits: warehouseAnalytics.reduce((s, w) => s + w.reservedUnits, 0),
        totalDamagedUnits: warehouseAnalytics.reduce((s, w) => s + w.damagedUnits, 0),
        totalExpiredUnits: warehouseAnalytics.reduce((s, w) => s + w.expiredUnits, 0),
        expiringBatchesSoonCount: expiringBatches,
        totalStockValue: roundCurrency(
          warehouseAnalytics.reduce((s, w) => s + w.stockValue, 0)
        ),
        movementCounts: movements.map((m) => ({
          movementType: m.movementType,
          count: m._count._all,
        })),
        warehouses: warehouseAnalytics,
      },
      payments: {
        onlineTransactionsTotal: paymentTxs.length,
        capturedOnline,
        failedOnline,
        onlineSuccessRatePct,
        totalRefundsCount: refunds.length,
        totalRefundsRupees,
        methodMix: Array.from(paymentMethodMap.values()),
      },
    };
  }

  static async buildDomainCsv(domain: AnalyticsDomain, days = 30): Promise<string> {
    const data = await this.getExecutiveAnalytics(days);

    if (domain === 'sellers') {
      const header = [
        'Seller Code',
        'Store Name',
        'Status',
        'Consignments',
        'Delivered',
        'Fulfillment %',
        'GMV INR',
        'Commission INR',
        'Net Payable INR',
      ];
      const rows = data.sellers.map((s) =>
        [
          csvCell(s.sellerCode),
          csvCell(s.storeName),
          csvCell(s.status),
          csvCell(s.consignmentCount),
          csvCell(s.deliveredCount),
          csvCell(s.fulfillmentRatePct),
          csvCell(s.gmv),
          csvCell(s.commissionPaid),
          csvCell(s.netPayable),
        ].join(',')
      );
      return [header.join(','), ...rows].join('\n');
    }

    if (domain === 'customers') {
      const header = ['Customer ID', 'Name', 'Phone', 'Order Count', 'Lifetime Spend INR'];
      const rows = data.customers.topCustomers.map((c) =>
        [
          csvCell(c.customerId),
          csvCell(c.fullName),
          csvCell(c.phone),
          csvCell(c.orderCount),
          csvCell(c.lifetimeSpend),
        ].join(',')
      );
      return [header.join(','), ...rows].join('\n');
    }

    if (domain === 'delivery') {
      const header = ['Partner Code', 'Name', 'Online', 'Completed Deliveries', 'Earnings INR', 'Rating'];
      const rows = data.delivery.partners.map((p) =>
        [
          csvCell(p.partnerCode),
          csvCell(p.fullName),
          csvCell(p.isOnline ? 'YES' : 'NO'),
          csvCell(p.completedDeliveries),
          csvCell(p.totalEarnings),
          csvCell(p.ratingAvg),
        ].join(',')
      );
      return [header.join(','), ...rows].join('\n');
    }

    if (domain === 'inventory') {
      const header = [
        'Warehouse Code',
        'Name',
        'City',
        'Available',
        'Reserved',
        'Damaged',
        'Expired',
        'Low Stock SKUs',
        'Stock Value INR',
      ];
      const rows = data.inventory.warehouses.map((w) =>
        [
          csvCell(w.code),
          csvCell(w.name),
          csvCell(w.city),
          csvCell(w.availableUnits),
          csvCell(w.reservedUnits),
          csvCell(w.damagedUnits),
          csvCell(w.expiredUnits),
          csvCell(w.lowStockSkus),
          csvCell(w.stockValue),
        ].join(',')
      );
      return [header.join(','), ...rows].join('\n');
    }

    if (domain === 'revenue') {
      const header = ['Ledger Entry Type', 'Credits INR', 'Debits INR'];
      const rows = data.revenue.ledgerSummary.map((l) =>
        [csvCell(l.entryType), csvCell(l.credit), csvCell(l.debit)].join(',')
      );
      return [header.join(','), ...rows].join('\n');
    }

    if (domain === 'payments') {
      const header = ['Payment Method', 'Order Count', 'Total Value INR'];
      const rows = data.payments.methodMix.map((m) =>
        [csvCell(m.method), csvCell(m.orderCount), csvCell(m.totalAmount)].join(',')
      );
      return [header.join(','), ...rows].join('\n');
    }

    // Default: top sales SKUs
    const header = ['SKU', 'Product Name', 'Units Sold', 'Revenue INR'];
    const rows = data.sales.topProducts.map((p) =>
      [csvCell(p.sku), csvCell(p.productName), csvCell(p.units), csvCell(p.revenue)].join(',')
    );
    return [header.join(','), ...rows].join('\n');
  }
}
