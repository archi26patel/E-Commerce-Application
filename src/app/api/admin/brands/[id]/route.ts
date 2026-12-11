import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { adminBrandSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('brand.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminBrandSchema.partial());
    const meta = await extractRequestMeta();
    const brand = await AdminCatalogService.updateBrand(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ brand });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/brands/[id]');
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('brand.manage');
    const { id } = await context.params;
    const meta = await extractRequestMeta();
    const res = await AdminCatalogService.deleteBrand(id, {
      id: actor.id,
      role: actor.activeRole,
      ...meta,
    });
    return ok(res);
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/brands/[id]');
  }
}
