import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { deliveryOtpVerifySchema } from '@/schemas/delivery';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('delivery.execute');
    const { id } = await context.params;
    const body = await parseJsonBody(request, deliveryOtpVerifySchema);
    const result = await DeliveryService.verifyOtpAndComplete(actor.id, id, body);
    return ok(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/delivery/assignments/[id]/verify-otp');
  }
}
