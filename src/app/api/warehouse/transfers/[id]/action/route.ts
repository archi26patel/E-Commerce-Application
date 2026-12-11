import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { warehouseTransferActionSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('inventory.transfer');
    const { id } = await context.params;
    const body = await parseJsonBody(request, warehouseTransferActionSchema);
    const transfer = await WarehouseService.transitionTransfer(actor.id, id, body.action);
    return ok({ transfer });
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/transfers/[id]/action');
  }
}
