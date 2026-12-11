// @vitest-environment node
import { afterAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';

const cookieStore = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
  headers: async () => new Headers(),
}));
import { BusinessRuleError } from '@/lib/errors';
import { AdminAnalyticsService } from '@/modules/admin/admin-analytics.service';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { AdminSellersService } from '@/modules/admin/admin-sellers.service';
import { SellerService } from '@/modules/sellers/seller.service';

describe('Super Admin Governance Database Integration', () => {
  const createdCategoryIds: string[] = [];
  const createdWarehouseIds: string[] = [];
  const createdCouponIds: string[] = [];
  let tempUserId: string | null = null;

  afterAll(async () => {
    for (const id of createdCouponIds) {
      await prisma.coupon.deleteMany({ where: { id } });
    }
    for (const id of createdWarehouseIds) {
      await prisma.warehouse.deleteMany({ where: { id } });
    }
    for (const id of createdCategoryIds) {
      await prisma.category.deleteMany({ where: { id } });
    }
    if (tempUserId) {
      await prisma.user.deleteMany({ where: { id: tempUserId } });
    }
    await prisma.$disconnect();
  });

  it('loads real platform KPIs, audit logs, and blocks negative inventory adjustments', async () => {
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: 'superadmin@quickora.in' },
    });
    const actor = { id: admin.id, role: 'SUPER_ADMIN', ipAddress: '127.0.0.1', userAgent: 'vitest' };

    const overview = await AdminAnalyticsService.getDashboardOverview(30);
    expect(overview.kpis.customerCount).toBeGreaterThan(0);
    expect(overview.warehousePerformance.length).toBeGreaterThanOrEqual(3);

    const csvReport = await AdminAnalyticsService.buildSalesReportCsv(30);
    expect(csvReport.csv).toContain('Order Number');
    expect(csvReport.csv).toContain('QK-2026-100001');

    const inventory = await AdminOperationsService.listInventory();
    expect(inventory.length).toBeGreaterThan(0);
    const sampleInv = inventory[0]!;

    await expect(
      AdminOperationsService.adjustInventory(actor, {
        inventoryId: sampleInv.id,
        availableDelta: -(sampleInv.availableQuantity + 999),
        reason: 'Attempt invalid negative delta',
      })
    ).rejects.toThrow(BusinessRuleError);

    const cat = await AdminCatalogService.createCategory(actor, {
      name: 'Admin Test Category',
      slug: `admin-test-cat-${Date.now()}`,
      defaultHsn: '2106',
      defaultGstRate: 5,
      defaultCommissionPct: 12,
      sortOrder: 99,
      isActive: true,
    });
    createdCategoryIds.push(cat.id);

    const wh = await AdminOperationsService.createWarehouse(actor, {
      code: `WH-TST-${Date.now().toString().slice(-4)}`,
      name: 'Admin Test Dark Store',
      addressLine: '12 Test Street',
      city: 'Pune',
      state: 'Maharashtra',
      stateCode: '27',
      pincode: '411001',
      latitude: 18.5204,
      longitude: 73.8567,
      serviceableRadiusKm: 5,
      operatingOpenTime: '06:00',
      operatingCloseTime: '23:59',
      status: 'ACTIVE',
    });
    createdWarehouseIds.push(wh.id);

    const coupon = await AdminFinanceService.createCoupon(actor, {
      code: `ADMTST${Date.now().toString().slice(-4)}`,
      title: 'Admin Test Coupon',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      minOrderAmount: 199,
      usageLimitPerUser: 2,
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 86400000),
      isActive: true,
    });
    createdCouponIds.push(coupon.id);

    const logs = await AdminGovernanceService.listAuditLogs({ limit: 15 });
    expect(logs.some((l) => l.action === 'CATEGORY_CREATED')).toBe(true);
    expect(logs.some((l) => l.action === 'WAREHOUSE_CREATED')).toBe(true);
  });

  it('approves seller KYC end-to-end and logs audit trail', async () => {
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: 'superadmin@quickora.in' },
    });
    const actor = { id: admin.id, role: 'SUPER_ADMIN', ipAddress: '127.0.0.1', userAgent: 'vitest' };

    const ts = Date.now().toString().slice(-6);
    const phone = `9654${ts}`;
    const reg = await SellerService.registerSeller({
      fullName: 'Admin KYC Test Seller',
      email: `kyc.admin.${ts}@quickora.test`,
      phone,
      password: 'Password@123',
      storeName: `Admin KYC Mart ${ts}`,
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { phone } });
    tempUserId = user.id;

    await SellerService.upsertBusinessAndBank(user.id, {
      legalName: 'KYC Mart Pvt Ltd',
      tradeName: 'KYC Mart',
      businessType: 'PRIVATE_LIMITED',
      gstin: `27AAACK${ts.slice(0, 4)}F1Z2`.slice(0, 15).padEnd(15, '1'),
      pan: 'AABCK1234L',
      fssaiNumber: '',
      pickupAddress: 'Plot 5, MIDC',
      stateCode: '27',
      pincode: '400050',
      supportEmail: `kyc.admin.${ts}@quickora.test`,
      supportPhone: phone,
      bankAccountHolderName: 'KYC Mart Pvt Ltd',
      bankAccountNumber: '112233445566',
      ifscCode: 'HDFC0000123',
      bankName: 'HDFC Bank',
    });

    await SellerService.submitKycDocuments(user.id, {
      documents: [
        {
          docType: 'PAN',
          fileKey: 'seller-kyc/test-pan.png',
          fileName: 'test-pan.png',
          mimeType: 'image/png',
        },
      ],
    });

    const approved = await AdminSellersService.reviewKyc(reg.seller.id, actor, {
      decision: 'APPROVE',
      remarks: 'All KYC documents validated by Vitest governance test',
    });
    expect(approved.status).toBe('ACTIVE');
    expect(approved.kycStatus).toBe('APPROVED');

    const logs = await AdminGovernanceService.listAuditLogs({ action: 'SELLER_KYC_APPROVED' });
    expect(logs.some((l) => l.resourceId === reg.seller.id)).toBe(true);
  });
});
