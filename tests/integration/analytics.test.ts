// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import { AnalyticsService } from '@/modules/analytics/analytics.service';

describe('Enterprise Analytics & Multi-Domain Report Export Integration', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('computes real database aggregations across sales, revenue, sellers, customers, delivery, inventory, and payments', async () => {
    const [analytics, rawOrderCount, rawWarehouseCount] = await Promise.all([
      AnalyticsService.getExecutiveAnalytics(365),
      prisma.order.count(),
      prisma.warehouse.count(),
    ]);

    expect(analytics.sales.totalOrders).toBe(rawOrderCount);
    expect(analytics.sales.totalGmv).toBeGreaterThanOrEqual(analytics.sales.deliveredGmv);
    expect(analytics.inventory.warehouses.length).toBe(rawWarehouseCount);
    expect(analytics.inventory.totalAvailableUnits).toBeGreaterThan(0);
    expect(analytics.sellers.length).toBeGreaterThanOrEqual(1);
    expect(analytics.customers.totalCustomers).toBeGreaterThanOrEqual(1);
    expect(analytics.delivery.totalPartnersCount).toBeGreaterThanOrEqual(1);
    expect(analytics.payments.onlineSuccessRatePct).toBeGreaterThanOrEqual(0);
  });

  it('builds CSV exports for every analytics domain with clean headers', async () => {
    const domains = [
      'sales',
      'revenue',
      'sellers',
      'customers',
      'delivery',
      'inventory',
      'payments',
    ] as const;

    for (const domain of domains) {
      const csv = await AnalyticsService.buildDomainCsv(domain, 365);
      const lines = csv.split('\n');
      expect(lines.length).toBeGreaterThanOrEqual(1);
      expect(lines[0]).toContain(',');
    }
  });
});
