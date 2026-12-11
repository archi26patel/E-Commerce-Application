import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { adminProductApprovalSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('product.approve');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminProductApprovalSchema);
    const meta = await extractRequestMeta();
    const product = await AdminCatalogService.reviewProduct(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ product });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/products/[id]/approve');
  }
}
