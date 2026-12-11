import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('order.view');
    const { id } = await context.params;
    const data = await WarehouseService.getFulfillmentOrderDetail(actor.id, id);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/warehouse/orders/[id]');
  }
}
