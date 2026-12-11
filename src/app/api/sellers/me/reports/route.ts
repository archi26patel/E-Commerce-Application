import { NextResponse } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission, requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const actor = await requireRole(['SELLER']);
    await requirePermission('report.view');
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format');

    const [orders, financials] = await Promise.all([
      SellerService.listMyOrders(actor.id),
      SellerService.getFinancials(actor.id),
    ]);

    if (format === 'csv') {
      const header = 'OrderNumber,Status,Warehouse,City,SubtotalINR,TaxINR,TotalINR,Date';
      const rows = orders.map(
        (o) =>
          `"${o.childOrderNumber}","${o.status}","${o.warehouseName}","${o.customerCity}",${o.subtotalAmount},${o.taxAmount},${o.totalAmount},"${o.createdAt}"`
      );
      const csv = [header, ...rows].join('\n');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="quickora-seller-sales-report.csv"',
        },
      });
    }

    return ok({ orders, financials });
  } catch (error) {
    return handleApiError(error, 'GET /api/sellers/me/reports');
  }
}
