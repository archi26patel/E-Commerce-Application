import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AnalyticsService } from '@/modules/analytics/analytics.service';
import { AdminReportsHubClient } from '@/components/analytics/admin-reports-hub-client';

export const dynamic = 'force-dynamic';

export default async function AdminSalesAnalyticsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const data = await AnalyticsService.getExecutiveAnalytics(30);
  return (
    <AdminReportsHubClient
      initialData={data}
      defaultTab="sales"
      heading="Sales, Category Mix & Product Analytics"
    />
  );
}
