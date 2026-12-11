import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { RefundsClient } from '@/components/admin/refunds-client';

export const dynamic = 'force-dynamic';

export default async function AdminRefundsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const data = await AdminFinanceService.listPaymentsAndRefunds();
  return <RefundsClient initialQueue={data.refundQueue} />;
}
