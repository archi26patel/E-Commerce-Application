import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { CommissionsClient } from '@/components/admin/commissions-client';

export const dynamic = 'force-dynamic';

export default async function AdminCommissionsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const data = await AdminFinanceService.listCommissionRules();
  return <CommissionsClient initialData={data} />;
}
