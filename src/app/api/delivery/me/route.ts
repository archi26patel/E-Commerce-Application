import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireRole } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryProfileUpdateSchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireRole(['DELIVERY_PARTNER', 'SUPER_ADMIN', 'ADMIN']);
    const data = await DeliveryService.getDashboardData(actor.id);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/delivery/me');
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireRole(['DELIVERY_PARTNER']);
    const body = await parseJsonBody(request, deliveryProfileUpdateSchema);
    const partner = await DeliveryService.updateProfile(actor.id, body);
    return ok({ partner });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/delivery/me');
  }
}
