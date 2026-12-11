import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { PaymentService } from '@/modules/payments/payment.service';
import { paymentFailureSchema } from '@/schemas/payments';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, paymentFailureSchema);
    const order = await PaymentService.handlePaymentFailure(actor.id, body);
    return ok({ order });
  } catch (error) {
    return handleApiError(error, 'POST /api/payments/failure');
  }
}
