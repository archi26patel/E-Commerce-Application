import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { adminOrderStatusUpdateSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('order.view');
    const { id } = await context.params;
    const order = await AdminOperationsService.getOrderDetail(id);
    return ok({ order });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/orders/[id]');
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('order.update');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminOrderStatusUpdateSchema);
    const meta = await extractRequestMeta();
    const result = await AdminOperationsService.updateOrderStatus(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/orders/[id]');
  }
}
