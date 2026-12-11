import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission, requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { sellerProductCreateSchema } from '@/schemas/seller';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireRole(['SELLER']);
    await requirePermission('product.view');
    const products = await SellerService.listMyProducts(actor.id);
    return ok({ products });
  } catch (error) {
    return handleApiError(error, 'GET /api/sellers/me/products');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRole(['SELLER']);
    await requirePermission('product.create');
    const body = await parseJsonBody(request, sellerProductCreateSchema);
    const meta = await extractRequestMeta();
    const product = await SellerService.createProduct(actor.id, body, meta);
    return created({ product });
  } catch (error) {
    return handleApiError(error, 'POST /api/sellers/me/products');
  }
}
