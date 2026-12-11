import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission, requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { sellerOrderProcessSchema } from '@/schemas/seller';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireRole(['SELLER']);
    await requirePermission('order.update');
    const { id } = await context.params;
    const body = await parseJsonBody(request, sellerOrderProcessSchema);
    const result = await SellerService.processMyOrder(actor.id, id, body);
    return ok({ result });
  } catch (error) {
    return handleApiError(error, 'POST /api/sellers/me/orders/[id]/process');
  }
}
