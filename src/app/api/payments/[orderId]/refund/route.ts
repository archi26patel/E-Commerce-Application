import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { PaymentService } from '@/modules/payments/payment.service';
import { issueRefundSchema } from '@/schemas/payments';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const actor = await requirePermission('refund.approve');
    const { orderId } = await context.params;
    const body = await parseJsonBody(request, issueRefundSchema);
    const refund = await PaymentService.issueRefund(
      orderId,
      { id: actor.id, role: actor.activeRole },
      body
    );
    return created({ refund });
  } catch (error) {
    return handleApiError(error, 'POST /api/payments/[orderId]/refund');
  }
}
