import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { SessionService } from '@/modules/auth/session.service';
import { CartService } from '@/modules/cart/cart.service';
import { applyCouponSchema } from '@/schemas/storefront';

export async function POST(request: Request) {
  try {
    const user = await SessionService.getCurrentUser();
    const body = await parseJsonBody(request, applyCouponSchema);
    const cart = await CartService.applyCoupon(user?.id ?? null, body.code);
    return ok({ cart });
  } catch (error) {
    return handleApiError(error, 'POST /api/cart/apply-coupon');
  }
}
