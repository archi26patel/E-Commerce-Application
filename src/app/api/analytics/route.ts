import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AnalyticsService, type AnalyticsDomain } from '@/modules/analytics/analytics.service';

export const dynamic = 'force-dynamic';

const ALLOWED_DOMAINS = new Set<AnalyticsDomain>([
  'overview',
  'sales',
  'revenue',
  'sellers',
  'customers',
  'delivery',
  'inventory',
  'payments',
]);

export async function GET(request: NextRequest) {
  try {
    await requirePermission('report.view');
    const sp = request.nextUrl.searchParams;
    const days = Number(sp.get('days') ?? '30') || 30;
    const rawDomain = (sp.get('domain') ?? 'overview') as AnalyticsDomain;
    const domain: AnalyticsDomain = ALLOWED_DOMAINS.has(rawDomain) ? rawDomain : 'overview';

    if (sp.get('format') === 'csv') {
      const csv = await AnalyticsService.buildDomainCsv(domain, days);
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="quickora-${domain}-${days}d.csv"`,
        },
      });
    }

    const analytics = await AnalyticsService.getExecutiveAnalytics(days);
    return ok({ analytics });
  } catch (error) {
    return handleApiError(error, 'GET /api/analytics');
  }
}
