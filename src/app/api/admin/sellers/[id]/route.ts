import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminSellersService } from '@/modules/admin/admin-sellers.service';
import { adminSellerStatusSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission('seller.view');
    const { id } = await context.params;
    const seller = await AdminSellersService.getSellerDetail(id);
    return ok({ seller });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/sellers/[id]');
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('seller.suspend');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminSellerStatusSchema);
    const meta = await extractRequestMeta();
    const seller = await AdminSellersService.updateSellerStatus(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ seller });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/sellers/[id]');
  }
}
