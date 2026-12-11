import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { SessionService } from '@/modules/auth/session.service';
import { CartService } from '@/modules/cart/cart.service';
import { addToCartSchema } from '@/schemas/storefront';

export async function POST(request: Request) {
  try {
    const user = await SessionService.getCurrentUser();
    const body = await parseJsonBody(request, addToCartSchema);
    const cart = await CartService.addItem(user?.id ?? null, body);
    return ok({ cart });
  } catch (error) {
    return handleApiError(error, 'POST /api/cart/items');
  }
}
