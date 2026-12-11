import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { SettlementsClient } from '@/components/admin/settlements-client';

export const dynamic = 'force-dynamic';

export default async function AdminSettlementsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const data = await AdminFinanceService.listSettlements();
  return <SettlementsClient initialData={data} />;
}
