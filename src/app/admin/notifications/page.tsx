import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { NotificationsClient } from '@/components/admin/notifications-client';

export const dynamic = 'force-dynamic';

export default async function AdminNotificationsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const templates = await AdminGovernanceService.getNotificationTemplates();
  return <NotificationsClient initialTemplates={templates} />;
}
