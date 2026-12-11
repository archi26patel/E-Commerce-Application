import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('delivery.execute');
    const { id } = await context.params;
    const assignment = await DeliveryService.getAssignmentDetail(actor.id, id);
    return ok({ assignment });
  } catch (error) {
    return handleApiError(error, 'GET /api/delivery/assignments/[id]');
  }
}
