import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission, requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireRole(['SELLER']);
    await requirePermission('order.view');
    const orders = await SellerService.listMyOrders(actor.id);
    return ok({ orders });
  } catch (error) {
    return handleApiError(error, 'GET /api/sellers/me/orders');
  }
}
