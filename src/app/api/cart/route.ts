import { handleApiError, ok } from '@/lib/api-response';
import { SessionService } from '@/modules/auth/session.service';
import { CartService } from '@/modules/cart/cart.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await SessionService.getCurrentUser();
    const cart = await CartService.getHydratedCart(user?.id ?? null);
    return ok({ cart });
  } catch (error) {
    return handleApiError(error, 'GET /api/cart');
  }
}
