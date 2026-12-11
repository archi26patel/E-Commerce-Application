import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requirePermission('product.view');
    const sp = request.nextUrl.searchParams;
    const products = await AdminCatalogService.listProducts({
      approvalStatus: sp.get('approvalStatus') ?? undefined,
      categoryId: sp.get('categoryId') ?? undefined,
      sellerId: sp.get('sellerId') ?? undefined,
      query: sp.get('q') ?? undefined,
    });
    return ok({ products });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/products');
  }
}
