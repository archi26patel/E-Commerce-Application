import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { warehouseStockTransferSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requirePermission('inventory.view');
    const data = await WarehouseService.listTransfers(actor.id);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/warehouse/transfers');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('inventory.transfer');
    const body = await parseJsonBody(request, warehouseStockTransferSchema);
    const transfer = await WarehouseService.createTransfer(actor.id, body);
    return created({ transfer });
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/transfers');
  }
}
