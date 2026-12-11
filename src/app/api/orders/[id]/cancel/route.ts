import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { PostOrderService } from '@/modules/orders/post-order.service';
import { cancelOrderSchema } from '@/schemas/orders';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('order.cancel');
    const { id } = await context.params;
    const body = await parseJsonBody(request, cancelOrderSchema);
    const order = await PostOrderService.cancelOrder(actor.id, id, body.reason);
    return ok({ order });
  } catch (error) {
    return handleApiError(error, 'POST /api/orders/[id]/cancel');
  }
}
