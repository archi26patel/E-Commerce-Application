import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { CheckoutService } from '@/modules/orders/checkout.service';
import { checkoutPlaceOrderSchema } from '@/schemas/orders';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('order.create');
    const body = await parseJsonBody(request, checkoutPlaceOrderSchema);
    const result = await CheckoutService.placeOrder(actor.id, body);
    if (result.deduplicated) {
      return ok({ order: result.order, deduplicated: true });
    }
    return created({ order: result.order, deduplicated: false });
  } catch (error) {
    return handleApiError(error, 'POST /api/checkout');
  }
}
