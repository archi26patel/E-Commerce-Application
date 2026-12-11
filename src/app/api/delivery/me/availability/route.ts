import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryAvailabilitySchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission('delivery.execute');
    const body = await parseJsonBody(request, deliveryAvailabilitySchema);
    const partner = await DeliveryService.setAvailability(actor.id, body);
    return ok({ partner });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/delivery/me/availability');
  }
}
