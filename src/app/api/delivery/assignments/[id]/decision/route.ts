import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryDecisionSchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('delivery.execute');
    const { id } = await context.params;
    const body = await parseJsonBody(request, deliveryDecisionSchema);
    const assignment = await DeliveryService.respondToAssignment(
      actor.id,
      id,
      body.decision,
      body.reason
    );
    return ok({ assignment });
  } catch (error) {
    return handleApiError(error, 'POST /api/delivery/assignments/[id]/decision');
  }
}
