import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryStatusUpdateSchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('delivery.execute');
    const { id } = await context.params;
    const body = await parseJsonBody(request, deliveryStatusUpdateSchema);
    const assignment = await DeliveryService.updateTransitStatus(
      actor.id,
      id,
      body.status,
      { latitude: body.latitude, longitude: body.longitude },
      body.notes
    );
    return ok({ assignment });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/delivery/assignments/[id]/status');
  }
}
