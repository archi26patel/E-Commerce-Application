import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryAssignmentCreateSchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requirePermission('delivery.execute');
    const data = await DeliveryService.getDashboardData(actor.id);
    return ok({ assignments: data.activeAssignments });
  } catch (error) {
    return handleApiError(error, 'GET /api/delivery/assignments');
  }
}

export async function POST(request: Request) {
  try {
    await requirePermission('delivery.assign');
    const body = await parseJsonBody(request, deliveryAssignmentCreateSchema);
    const assignment = await DeliveryService.assignOrderToPartner(
      body.fulfillmentOrderId,
      body.partnerId
    );
    return created(assignment);
  } catch (error) {
    return handleApiError(error, 'POST /api/delivery/assignments');
  }
}
