import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { warehouseBatchWriteOffSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requirePermission('inventory.view');
    const data = await WarehouseService.listBatches(actor.id);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/warehouse/batches');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('inventory.update');
    const body = await parseJsonBody(request, warehouseBatchWriteOffSchema);
    const batch = await WarehouseService.writeOffExpiredBatch(actor.id, body.batchId, body.reason);
    return ok({ batch });
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/batches');
  }
}
