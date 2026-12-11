import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminAnalyticsService } from '@/modules/admin/admin-analytics.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requirePermission('report.view');
    const sp = request.nextUrl.searchParams;
    const days = Number(sp.get('days') ?? '30') || 30;
    const format = sp.get('format');

    if (format === 'csv') {
      const report = await AdminAnalyticsService.buildSalesReportCsv(days);
      return new Response(report.csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="quickora-admin-sales-${days}d.csv"`,
        },
      });
    }

    const overview = await AdminAnalyticsService.getDashboardOverview(days);
    return ok({ overview });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/reports');
  }
}
