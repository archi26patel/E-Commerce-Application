import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AnalyticsService } from '@/modules/analytics/analytics.service';
import { AdminReportsHubClient } from '@/components/analytics/admin-reports-hub-client';

export const dynamic = 'force-dynamic';

export default async function AdminRevenueAnalyticsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const data = await AnalyticsService.getExecutiveAnalytics(90);
  return (
    <AdminReportsHubClient
      initialData={data}
      defaultTab="revenue"
      heading="Marketplace Revenue, Commission & GST Analytics"
    />
  );
}
