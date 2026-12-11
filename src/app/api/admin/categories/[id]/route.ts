import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { adminCategorySchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('category.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminCategorySchema.partial());
    const meta = await extractRequestMeta();
    const category = await AdminCatalogService.updateCategory(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ category });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/categories/[id]');
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('category.manage');
    const { id } = await context.params;
    const meta = await extractRequestMeta();
    const res = await AdminCatalogService.deleteCategory(id, {
      id: actor.id,
      role: actor.activeRole,
      ...meta,
    });
    return ok(res);
  } catch (error) {
    return handleApiError(error, 'DELETE /api/admin/categories/[id]');
  }
}
