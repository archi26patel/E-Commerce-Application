import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission, requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { sellerProductUpdateSchema } from '@/schemas/seller';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireRole(['SELLER']);
    await requirePermission('product.update');
    const { id } = await context.params;
    const body = await parseJsonBody(request, sellerProductUpdateSchema);
    const product = await SellerService.updateMyProduct(actor.id, id, body);
    return ok({ product });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/sellers/me/products/[id]');
  }
}
