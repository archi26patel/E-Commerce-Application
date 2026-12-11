import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { warehouseStockOutwardSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('inventory.update');
    const body = await parseJsonBody(request, warehouseStockOutwardSchema);
    const inventory = await WarehouseService.recordOutward(actor.id, body);
    return ok({ inventory });
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/inventory/outward');
  }
}
