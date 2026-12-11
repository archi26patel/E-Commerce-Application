import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { SessionService } from '@/modules/auth/session.service';
import { CartService } from '@/modules/cart/cart.service';
import { updateCartItemSchema } from '@/schemas/storefront';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const user = await SessionService.getCurrentUser();
    const body = await parseJsonBody(request, updateCartItemSchema);
    const cart = await CartService.updateItemQuantity(user?.id ?? null, id, body.quantity);
    return ok({ cart });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/cart/items/[id]');
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const user = await SessionService.getCurrentUser();
    const cart = await CartService.updateItemQuantity(user?.id ?? null, id, 0);
    return ok({ cart });
  } catch (error) {
    return handleApiError(error, 'DELETE /api/cart/items/[id]');
  }
}
