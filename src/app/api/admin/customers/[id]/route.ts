import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminUsersService } from '@/modules/admin/admin-users.service';
import { adminUpdateCustomerStatusSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('user.view');
    const { id } = await context.params;
    const customer = await AdminUsersService.getCustomerDetail(id);
    return ok({ customer });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/customers/[id]');
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('user.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminUpdateCustomerStatusSchema);
    const meta = await extractRequestMeta();
    const updated = await AdminUsersService.updateCustomerStatus(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ customer: updated });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/customers/[id]');
  }
}
