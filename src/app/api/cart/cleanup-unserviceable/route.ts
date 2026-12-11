import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { CartService } from '@/modules/cart/cart.service';
import { checkoutPreviewSchema } from '@/schemas/orders';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, checkoutPreviewSchema);
    const result = await CartService.removeUnserviceableItems(actor.id, body.addressId);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/cart/cleanup-unserviceable');
  }
}
