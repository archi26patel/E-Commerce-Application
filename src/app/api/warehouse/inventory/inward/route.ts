import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { warehouseStockInwardSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('inventory.update');
    const body = await parseJsonBody(request, warehouseStockInwardSchema);
    const inventory = await WarehouseService.recordInward(actor.id, body);
    return created({ inventory });
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/inventory/inward');
  }
}
