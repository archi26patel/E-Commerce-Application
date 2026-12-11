import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminAnalyticsService } from '@/modules/admin/admin-analytics.service';
import { AdminDashboardClient } from '@/components/admin/admin-dashboard-client';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const data = await AdminAnalyticsService.getDashboardOverview(30);
  return <AdminDashboardClient initialData={data} />;
}
