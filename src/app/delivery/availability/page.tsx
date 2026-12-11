import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { DeliveryDashboardClient } from '@/components/delivery/delivery-dashboard-client';

export const dynamic = 'force-dynamic';

export default async function DeliveryAvailabilityPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const data = await DeliveryService.getDashboardData(user.id);
  return <DeliveryDashboardClient initialData={data} />;
}
