import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { adminCmsBannerSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('cms.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminCmsBannerSchema.partial());
    const meta = await extractRequestMeta();
    const banner = await AdminGovernanceService.updateCmsBanner(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ banner });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/cms/[id]');
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('cms.manage');
    const { id } = await context.params;
    const meta = await extractRequestMeta();
    const result = await AdminGovernanceService.deleteCmsBanner(id, {
      id: actor.id,
      role: actor.activeRole,
      ...meta,
    });
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/cms/[id]');
  }
}
