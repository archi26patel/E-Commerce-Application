import { LedgerDirection, LedgerEntryType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { ForbiddenError, NotFoundError } from '@/lib/errors';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { formatIndianDateTime, formatINR, roundCurrency } from '@/utils/format';

export class InvoiceCommissionService {
  static async generateInvoiceAndCommission(
    fulfillmentOrderId: string,
    txClient?: Prisma.TransactionClient
  ) {
    if (!txClient) {
      return prisma.$transaction((tx) => this.generateInTx(fulfillmentOrderId, tx));
    }
    return this.generateInTx(fulfillmentOrderId, txClient);
  }

  private static async generateInTx(
    fulfillmentOrderId: string,
    db: Prisma.TransactionClient
  ) {
    await db.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(928174)`);

    const fo = await db.fulfillmentOrder.findUnique({
      where: { id: fulfillmentOrderId },
      include: {
        parentOrder: {
          include: {
            address: true,
          },
        },
        seller: {
          include: {
            businessProfile: { select: { legalName: true } },
          },
        },
        items: {
          include: {
            variant: {
              include: {
                product: {
                  include: {
                    category: { select: { id: true, defaultCommissionPct: true } },
                  },
                },
              },
            },
          },
        },
        invoice: true,
        commission: true,
      },
    });

    if (!fo) {
      throw new NotFoundError('Fulfillment order not found for invoice/commission accrual');
    }

    // 1. Sequential FY Tax Invoice Generation (Idempotent)
    let invoice = fo.invoice;
    if (!invoice) {
      const gstCfg = await AdminFinanceService.getGstConfig();
      const year = new Date().getFullYear();
      const seriesPrefix = `${gstCfg.invoicePrefix}-${year}-`;
      const existingInvoices = await db.invoice.findMany({
        where: { invoiceNumber: { startsWith: seriesPrefix } },
        select: { invoiceNumber: true },
      });
      const maxSeq = existingInvoices.reduce((max, row) => {
        const suffix = Number.parseInt(row.invoiceNumber.slice(seriesPrefix.length), 10);
        return Number.isFinite(suffix) && suffix > max ? suffix : max;
      }, 0);
      const invoiceNumber = `${seriesPrefix}${String(maxSeq + 1).padStart(6, '0')}`;

      const subtotalTaxable = roundCurrency(
        fo.items.reduce((sum, i) => sum + Number(i.taxableAmount), 0)
      );
      const cgstTotal = roundCurrency(
        fo.items.reduce((sum, i) => sum + Number(i.cgstAmount), 0)
      );
      const sgstTotal = roundCurrency(
        fo.items.reduce((sum, i) => sum + Number(i.sgstAmount), 0)
      );
      const igstTotal = roundCurrency(
        fo.items.reduce((sum, i) => sum + Number(i.igstAmount), 0)
      );

      invoice = await db.invoice.create({
        data: {
          invoiceNumber,
          orderId: fo.parentOrderId,
          fulfillmentOrderId: fo.id,
          sellerId: fo.sellerId,
          sellerLegalName: fo.seller.businessProfile?.legalName ?? fo.seller.storeName,
          sellerGstin: fo.seller.gstin,
          sellerStateCode: fo.seller.stateCode,
          customerName: fo.parentOrder.address?.recipientName ?? 'Customer',
          customerStateCode: fo.parentOrder.address?.stateCode ?? fo.seller.stateCode,
          customerAddressText: fo.parentOrder.address
            ? `${fo.parentOrder.address.line1}, ${fo.parentOrder.address.city}, ${fo.parentOrder.address.state} - ${fo.parentOrder.address.pincode}`
            : 'India',
          subtotalTaxable,
          cgstTotal,
          sgstTotal,
          igstTotal,
          grandTotal: Number(fo.totalAmount),
          items: {
            create: fo.items.map((i) => ({
              sku: i.sku,
              productName: i.productName,
              hsnCode: i.hsnCode,
              quantity: i.quantity,
              unitPrice: Number(i.unitPrice),
              taxableAmount: Number(i.taxableAmount),
              gstRate: Number(i.gstRate),
              cgstAmount: Number(i.cgstAmount),
              sgstAmount: Number(i.sgstAmount),
              igstAmount: Number(i.igstAmount),
              lineTotal: Number(i.lineTotal),
            })),
          },
        },
      });
    }

    // 2. Hierarchical Seller Commission Calculation & Financial Ledger (Idempotent)
    let commission = fo.commission;
    if (!commission) {
      const primaryCategory = fo.items[0]?.variant.product.category;
      const categoryId = primaryCategory?.id ?? null;

      const rules = await db.sellerCommissionRule.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      });

      const exactRule =
        rules.find((r) => r.sellerId === fo.sellerId && r.categoryId === categoryId) ??
        rules.find((r) => r.sellerId === fo.sellerId && !r.categoryId) ??
        rules.find((r) => !r.sellerId && r.categoryId === categoryId) ??
        rules.find((r) => !r.sellerId && !r.categoryId);

      const percentageRate = exactRule
        ? Number(exactRule.percentageRate)
        : primaryCategory
          ? Number(primaryCategory.defaultCommissionPct)
          : 10;
      const fixedFee = exactRule ? Number(exactRule.fixedFee) : 0;

      const gstCfg = await AdminFinanceService.getGstConfig();
      const grossAmount = Number(fo.totalAmount);
      const commissionAmount = roundCurrency((grossAmount * percentageRate) / 100 + fixedFee);
      const gstOnCommission = roundCurrency(
        (commissionAmount * gstCfg.commissionGstRate) / 100
      );
      const netSellerPayable = roundCurrency(
        Math.max(0, grossAmount - commissionAmount - gstOnCommission)
      );

      commission = await db.sellerCommission.create({
        data: {
          fulfillmentOrderId: fo.id,
          sellerId: fo.sellerId,
          grossAmount,
          commissionRate: percentageRate,
          commissionAmount,
          gstOnCommission,
          netSellerPayable,
          status: 'ACCRUED',
        },
      });

      await db.financialLedger.createMany({
        data: [
          {
            entryType: LedgerEntryType.PLATFORM_COMMISSION,
            direction: LedgerDirection.CREDIT,
            amount: commissionAmount,
            orderId: fo.parentOrderId,
            fulfillmentOrderId: fo.id,
            sellerId: fo.sellerId,
            referenceNumber: invoice.invoiceNumber,
            notes: `Marketplace commission (${percentageRate}%) for ${fo.childOrderNumber}`,
          },
          {
            entryType: LedgerEntryType.COMMISSION_GST,
            direction: LedgerDirection.CREDIT,
            amount: gstOnCommission,
            orderId: fo.parentOrderId,
            fulfillmentOrderId: fo.id,
            sellerId: fo.sellerId,
            referenceNumber: invoice.invoiceNumber,
            notes: `GST ${gstCfg.commissionGstRate}% on marketplace commission`,
          },
          {
            entryType: LedgerEntryType.SELLER_PAYABLE,
            direction: LedgerDirection.DEBIT,
            amount: netSellerPayable,
            orderId: fo.parentOrderId,
            fulfillmentOrderId: fo.id,
            sellerId: fo.sellerId,
            referenceNumber: invoice.invoiceNumber,
            notes: `Net payable accrued to seller for ${fo.childOrderNumber}`,
          },
        ],
      });
    }

    return { invoice, commission };
  }

  static async getInvoiceForViewer(
    invoiceId: string,
    actor: { id: string; roles: string[] }
  ) {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        items: true,
        order: { select: { userId: true, orderNumber: true } },
        seller: { select: { userId: true, storeName: true } },
      },
    });
    if (!invoice) {
      throw new NotFoundError('Tax invoice not found');
    }

    const isAdmin = actor.roles.includes('SUPER_ADMIN') || actor.roles.includes('ADMIN');
    const isBuyer = invoice.order.userId === actor.id;
    const isSeller = invoice.seller.userId === actor.id;
    if (!isAdmin && !isBuyer && !isSeller) {
      throw new ForbiddenError('Not authorized to access this tax invoice');
    }

    return invoice;
  }

  static renderInvoiceHtml(
    invoice: Awaited<ReturnType<typeof InvoiceCommissionService.getInvoiceForViewer>>
  ): string {
    const escape = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const rows = invoice.items
      .map(
        (i) => `
      <tr>
        <td>${escape(i.productName)} (${escape(i.sku)})</td>
        <td>${escape(i.hsnCode)}</td>
        <td style="text-align:right">${i.quantity}</td>
        <td style="text-align:right">${formatINR(Number(i.taxableAmount))}</td>
        <td style="text-align:right">${Number(i.gstRate)}%</td>
        <td style="text-align:right">${formatINR(Number(i.cgstAmount))}</td>
        <td style="text-align:right">${formatINR(Number(i.sgstAmount))}</td>
        <td style="text-align:right">${formatINR(Number(i.igstAmount))}</td>
        <td style="text-align:right"><strong>${formatINR(Number(i.lineTotal))}</strong></td>
      </tr>`
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${escape(invoice.invoiceNumber)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #111; margin: 32px; line-height: 1.5; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #16a34a; padding-bottom: 16px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { border: 1px solid #e5e7eb; padding: 8px; }
    th { background: #f9fafb; text-align: left; }
    .totals { margin-top: 20px; text-align: right; font-size: 14px; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1 style="margin:0;color:#16a34a">QUICKORA TAX INVOICE</h1>
      <p style="margin:4px 0 0;font-size:13px">Invoice #: <strong>${escape(invoice.invoiceNumber)}</strong></p>
      <p style="margin:2px 0 0;font-size:12px;color:#555">Order #: ${escape(invoice.order.orderNumber)}</p>
    </div>
    <div style="text-align:right;font-size:13px">
      <p style="margin:0">Issued: ${escape(formatIndianDateTime(invoice.issuedAt))}</p>
      <p style="margin:2px 0 0">Place of Supply State Code: ${escape(invoice.customerStateCode)}</p>
    </div>
  </div>
  <div class="grid">
    <div>
      <strong>Sold By</strong><br />
      ${escape(invoice.sellerLegalName)}<br />
      GSTIN: ${escape(invoice.sellerGstin ?? 'Unregistered')}<br />
      State Code: ${escape(invoice.sellerStateCode)}
    </div>
    <div>
      <strong>Billed / Shipped To</strong><br />
      ${escape(invoice.customerName)}<br />
      ${escape(invoice.customerAddressText)}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Item & SKU</th><th>HSN</th><th>Qty</th><th>Taxable</th><th>GST%</th>
        <th>CGST</th><th>SGST</th><th>IGST</th><th>Total</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <p>Taxable Subtotal: ${formatINR(Number(invoice.subtotalTaxable))}</p>
    <p>CGST: ${formatINR(Number(invoice.cgstTotal))} | SGST: ${formatINR(Number(invoice.sgstTotal))} | IGST: ${formatINR(Number(invoice.igstTotal))}</p>
    <p style="font-size:18px"><strong>Grand Total: ${formatINR(Number(invoice.grandTotal))}</strong></p>
  </div>
</body>
</html>`;
  }
}
