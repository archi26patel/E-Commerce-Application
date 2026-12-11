import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { GstClient } from '@/components/admin/gst-client';

export const dynamic = 'force-dynamic';

export default async function AdminGstPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const config = await AdminFinanceService.getGstConfig();
  return <GstClient initialConfig={config} />;
}
