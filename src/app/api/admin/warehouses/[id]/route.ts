import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { adminWarehouseSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('warehouse.view');
    const { id } = await context.params;
    const warehouse = await AdminOperationsService.getWarehouseDetail(id);
    return ok({ warehouse });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/warehouses/[id]');
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('warehouse.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminWarehouseSchema.partial());
    const meta = await extractRequestMeta();
    const warehouse = await AdminOperationsService.updateWarehouse(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ warehouse });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/warehouses/[id]');
  }
}
