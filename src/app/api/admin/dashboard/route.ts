import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminAnalyticsService } from '@/modules/admin/admin-analytics.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requirePermission('report.view');
    const daysParam = Number(request.nextUrl.searchParams.get('days') ?? '30');
    const days = Number.isFinite(daysParam) && daysParam > 0 && daysParam <= 365 ? daysParam : 30;
    const data = await AdminAnalyticsService.getDashboardOverview(days);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/dashboard');
  }
}
