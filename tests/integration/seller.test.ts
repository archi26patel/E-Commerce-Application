// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import { SellerService } from '@/modules/sellers/seller.service';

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

const testPhone = '9822223344';

describe('Seller Panel Database Integration', () => {
  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { phone: testPhone } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { phone: testPhone } });
    await prisma.$disconnect();
  });

  it('registers seller, masks sensitive PAN/bank fields, submits KYC, and blocks cross-seller IDOR', async () => {
    const reg = await SellerService.registerSeller({
      fullName: 'Test Merchant Owner',
      phone: testPhone,
      email: 'merchant.test@quickora.in',
      password: 'Password@123',
      storeName: 'Test Agro Store',
    });
    expect(reg.seller.status).toBe('ONBOARDING');

    const user = await prisma.user.findUniqueOrThrow({ where: { phone: testPhone } });

    const updated = await SellerService.upsertBusinessAndBank(user.id, {
      legalName: 'Test Agro Private Limited',
      tradeName: 'Test Agro Store',
      businessType: 'PRIVATE_LIMITED',
      gstin: '27AAACT9999R1Z1',
      pan: 'AAACT9999R',
      fssaiNumber: '',
      pickupAddress: 'Plot 5, Navi Mumbai',
      stateCode: '27',
      pincode: '400703',
      supportEmail: 'help@testagro.in',
      supportPhone: testPhone,
      bankAccountHolderName: 'Test Agro Private Limited',
      bankAccountNumber: '987654321098',
      ifscCode: 'ICIC0000123',
      bankName: 'ICICI Bank',
    });

    expect(updated.businessProfile?.panMasked).toBe('AA******9R');
    expect(updated.bankAccount?.accountNumberMasked).toBe('XXXXXXXX1098');
    expect(updated.businessProfile).not.toHaveProperty('panEncrypted');
    expect(updated.bankAccount).not.toHaveProperty('accountNumberEncrypted');
    expect(JSON.stringify(updated)).not.toContain('987654321098');

    const kyc = await SellerService.submitKycDocuments(user.id, {
      documents: [
        {
          docType: 'GST_CERT',
          fileKey: 'seller-kyc/test-gst.pdf',
          fileName: 'test-gst.pdf',
          mimeType: 'application/pdf',
        },
      ],
    });
    expect(kyc.kycStatus).toBe('SUBMITTED');
    expect(kyc.status).toBe('KYC_SUBMITTED');

    // Cross-seller IDOR guard: new seller cannot modify FreshMart's product
    const freshMartProduct = await prisma.product.findFirstOrThrow({
      where: { slug: 'ratnagiri-alphonso-mango' },
    });
    await expect(
      SellerService.updateMyProduct(user.id, freshMartProduct.id, { name: 'Hijacked Name' })
    ).rejects.toThrow(/only modify your own/i);

    // Seeded Seller 1 reads real dashboard & financial data & blocks negative stock
    const seller1 = await prisma.user.findUniqueOrThrow({ where: { phone: '9000000003' } });
    const dash = await SellerService.getDashboardStats(seller1.id);
    expect(dash.kpis.productCount).toBeGreaterThan(0);

    const financials = await SellerService.getFinancials(seller1.id);
    expect(financials.commissions.length).toBeGreaterThan(0);
    expect(financials.payouts.length).toBeGreaterThan(0);

    const wh = await prisma.warehouse.findFirstOrThrow({ where: { code: 'WH-MUM-BND' } });
    const mangoVar = await prisma.productVariant.findUniqueOrThrow({
      where: { sku: 'FF-MNG-500' },
    });
    await expect(
      SellerService.updateMyStock(seller1.id, {
        warehouseId: wh.id,
        variantId: mangoVar.id,
        quantityDelta: -9999,
      })
    ).rejects.toThrow(/Insufficient available stock/i);
  });
});
