import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { SupportCancellationsClient } from '@/components/support/support-queue-client';

export const dynamic = 'force-dynamic';

export default async function SupportCancellationsPage() {
  await requirePortalPageAccess(['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'], '/support/login');
  const data = await SupportService.getDashboardAndReports();
  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Order Cancellation Requests</h1>
      <SupportCancellationsClient initialRows={data.cancellations} />
    </div>
  );
}
