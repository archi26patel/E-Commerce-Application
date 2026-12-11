import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { CouponsClient } from '@/components/admin/coupons-client';

export const dynamic = 'force-dynamic';

export default async function AdminCouponsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const coupons = await AdminFinanceService.listCoupons();
  return <CouponsClient initialCoupons={coupons} />;
}
