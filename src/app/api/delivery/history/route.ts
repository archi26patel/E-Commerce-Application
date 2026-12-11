import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requirePermission('delivery.execute');
    const history = await DeliveryService.getHistory(actor.id);
    return ok({ history });
  } catch (error) {
    return handleApiError(error, 'GET /api/delivery/history');
  }
}
