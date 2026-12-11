import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { adminCategorySchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('category.manage');
    const categories = await AdminCatalogService.listCategories();
    return ok({ categories });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/categories');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('category.manage');
    const body = await parseJsonBody(request, adminCategorySchema);
    const meta = await extractRequestMeta();
    const category = await AdminCatalogService.createCategory(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return created({ category });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/categories');
  }
}
