import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { warehouseAdjustmentSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('inventory.update');
    const body = await parseJsonBody(request, warehouseAdjustmentSchema);
    const result = await WarehouseService.adjustStock(actor.id, body);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/inventory/adjust');
  }
}
