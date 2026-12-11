import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryLocationPingSchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('delivery.execute');
    const body = await parseJsonBody(request, deliveryLocationPingSchema);
    const location = await DeliveryService.pingLocation(actor.id, body);
    return created({ location });
  } catch (error) {
    return handleApiError(error, 'POST /api/delivery/me/location');
  }
}
