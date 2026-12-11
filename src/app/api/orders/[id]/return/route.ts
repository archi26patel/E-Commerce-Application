import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { PostOrderService } from '@/modules/orders/post-order.service';
import { returnRequestSchema } from '@/schemas/orders';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const body = await parseJsonBody(request, returnRequestSchema);
    const returnRequest = await PostOrderService.requestReturn(actor.id, id, body);
    return created({ returnRequest });
  } catch (error) {
    return handleApiError(error, 'POST /api/orders/[id]/return');
  }
}
