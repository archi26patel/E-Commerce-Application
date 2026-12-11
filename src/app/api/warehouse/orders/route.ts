import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requirePermission('order.view');
    const data = await WarehouseService.listFulfillmentOrders(actor.id);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/warehouse/orders');
  }
}
