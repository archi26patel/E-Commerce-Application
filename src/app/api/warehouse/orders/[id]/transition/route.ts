import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { warehouseFulfillmentTransitionSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('order.update');
    const { id } = await context.params;
    const body = await parseJsonBody(request, warehouseFulfillmentTransitionSchema);
    const order = await WarehouseService.transitionFulfillmentOrder(
      actor.id,
      id,
      body.action,
      body.notes
    );
    return ok({ order });
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/orders/[id]/transition');
  }
}
