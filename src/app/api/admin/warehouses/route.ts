import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { adminWarehouseSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('warehouse.view');
    const warehouses = await AdminOperationsService.listWarehouses();
    return ok({ warehouses });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/warehouses');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('warehouse.manage');
    const body = await parseJsonBody(request, adminWarehouseSchema);
    const meta = await extractRequestMeta();
    const warehouse = await AdminOperationsService.createWarehouse(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return created({ warehouse });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/warehouses');
  }
}
