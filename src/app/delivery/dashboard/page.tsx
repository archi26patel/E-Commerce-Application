import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { DeliveryDashboardClient } from '@/components/delivery/delivery-dashboard-client';
import { LiveTrackerListener } from '@/components/shared/live-tracker-listener';

export const dynamic = 'force-dynamic';

export default async function DeliveryDashboardPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const data = await DeliveryService.getDashboardData(user.id);
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <LiveTrackerListener channel={`delivery:${data.partner.id}`} />
      </div>
      <DeliveryDashboardClient initialData={data} />
    </div>
  );
}
