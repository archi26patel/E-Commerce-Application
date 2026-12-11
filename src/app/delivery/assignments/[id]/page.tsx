import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { DeliveryAssignmentDetailClient } from '@/components/delivery/delivery-assignment-detail-client';

export const dynamic = 'force-dynamic';

export default async function DeliveryAssignmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const { id } = await params;
  const assignment = await DeliveryService.getAssignmentDetail(user.id, id);
  return <DeliveryAssignmentDetailClient assignment={assignment} />;
}
