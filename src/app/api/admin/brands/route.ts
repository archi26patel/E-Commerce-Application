import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { adminBrandSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('brand.manage');
    const brands = await AdminCatalogService.listBrands();
    return ok({ brands });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/brands');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('brand.manage');
    const body = await parseJsonBody(request, adminBrandSchema);
    const meta = await extractRequestMeta();
    const brand = await AdminCatalogService.createBrand(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return created({ brand });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/brands');
  }
}
