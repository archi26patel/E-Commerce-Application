import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { PaymentService } from '@/modules/payments/payment.service';
import { createPaymentOrderSchema } from '@/schemas/payments';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, createPaymentOrderSchema);
    const data = await PaymentService.createPaymentOrder(
      actor.id,
      body.orderId,
      body.preferredMethod
    );
    return created(data);
  } catch (error) {
    return handleApiError(error, 'POST /api/payments/create-order');
  }
}
