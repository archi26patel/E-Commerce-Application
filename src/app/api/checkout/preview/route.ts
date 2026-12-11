import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { CheckoutService } from '@/modules/orders/checkout.service';
import { checkoutPreviewSchema } from '@/schemas/orders';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, checkoutPreviewSchema);
    const preview = await CheckoutService.previewCheckout(actor.id, body.addressId);
    return ok({ preview });
  } catch (error) {
    return handleApiError(error, 'POST /api/checkout/preview');
  }
}
