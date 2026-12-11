import { prisma } from '@/lib/prisma';
import { roundCurrency } from '@/utils/format';

export class AdminAnalyticsService {
  static async getDashboardOverview(days = 30) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [
      orders,
      pendingKycCount,
      pendingProductsCount,
      customerCount,
      activeSellersCount,
      warehouses,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.order.findMany({
        where: { placedAt: { gte: since } },
        orderBy: { placedAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          paymentMethod: true,
          totalAmount: true,
          taxAmount: true,
          discountAmount: true,
          placedAt: true,
          fulfillmentOrders: {
            select: {
              warehouseId: true,
              status: true,
              totalAmount: true,
              commission: { select: { commissionAmount: true, gstOnCommission: true } },
            },
          },
        },
      }),
      prisma.seller.count({ where: { kycStatus: { in: ['PENDING', 'SUBMITTED'] } } }),
      prisma.product.count({ where: { approvalStatus: 'PENDING_APPROVAL' } }),
      prisma.user.count({
        where: { userRoles: { some: { role: { code: 'CUSTOMER' } } } },
      }),
      prisma.seller.count({ where: { status: 'ACTIVE' } }),
      prisma.warehouse.findMany({
        select: { id: true, code: true, name: true, city: true, status: true },
        orderBy: { code: 'asc' },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          action: true,
          resourceType: true,
          actorRole: true,
          createdAt: true,
        },
      }),
    ]);

    const nonFailedOrders = orders.filter(
      (o) => o.status !== 'CANCELLED' && o.status !== 'PAYMENT_FAILED'
    );
    const gmv = roundCurrency(nonFailedOrders.reduce((acc, o) => acc + Number(o.totalAmount), 0));
    const netCommissionRevenue = roundCurrency(
      nonFailedOrders.reduce(
        (sum, o) =>
          sum +
          o.fulfillmentOrders.reduce(
            (sub, fo) =>
              sub +
              (fo.commission
                ? Number(fo.commission.commissionAmount) + Number(fo.commission.gstOnCommission)
                : 0),
            0
          ),
        0
      )
    );
    const activeOrdersCount = orders.filter(
      (o) =>
        !['DELIVERED', 'CANCELLED', 'REFUNDED', 'PAYMENT_FAILED', 'REPLACED'].includes(o.status)
    ).length;

    const byDay = new Map<string, { date: string; gmv: number; orders: number }>();
    for (const o of nonFailedOrders) {
      const key = o.placedAt.toISOString().slice(0, 10);
      const curr = byDay.get(key) ?? { date: key, gmv: 0, orders: 0 };
      curr.gmv = roundCurrency(curr.gmv + Number(o.totalAmount));
      curr.orders += 1;
      byDay.set(key, curr);
    }

    const whStats = warehouses.map((wh) => {
      const matching = nonFailedOrders.flatMap((o) =>
        o.fulfillmentOrders.filter((fo) => fo.warehouseId === wh.id)
      );
      return {
        ...wh,
        orderCount: matching.length,
        gmv: roundCurrency(matching.reduce((sum, fo) => sum + Number(fo.totalAmount), 0)),
      };
    });

    return {
      kpis: {
        gmv,
        netCommissionRevenue,
        totalOrders: orders.length,
        activeOrdersCount,
        pendingKycCount,
        pendingProductsCount,
        customerCount,
        activeSellersCount,
      },
      timeSeries: Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date)),
      warehousePerformance: whStats,
      recentAuditLogs: recentAuditLogs.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  }

  static async buildSalesReportCsv(days = 30) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const orders = await prisma.order.findMany({
      where: { placedAt: { gte: since } },
      orderBy: { placedAt: 'desc' },
      include: {
        user: { select: { phone: true, profile: { select: { fullName: true } } } },
        address: { select: { city: true, pincode: true } },
      },
    });

    const headers = [
      'Order Number',
      'Date',
      'Customer',
      'Phone',
      'City',
      'Pincode',
      'Status',
      'Payment Method',
      'Payment Status',
      'Subtotal INR',
      'Discount INR',
      'Tax INR',
      'Total INR',
    ];

    const rows = orders.map((o) => [
      o.orderNumber,
      o.placedAt.toISOString(),
      o.user.profile?.fullName ?? 'Customer',
      o.user.phone,
      o.address?.city ?? '',
      o.address?.pincode ?? '',
      o.status,
      o.paymentMethod,
      o.paymentStatus,
      Number(o.subtotalAmount).toFixed(2),
      Number(o.discountAmount).toFixed(2),
      Number(o.taxAmount).toFixed(2),
      Number(o.totalAmount).toFixed(2),
    ]);

    return {
      headers,
      rows,
      csv: [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n'),
    };
  }
}
