import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { adminRefundApproveSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const actor = await requirePermission('refund.approve');
    const { orderId } = await context.params;
    const body = await parseJsonBody(request, adminRefundApproveSchema);
    const meta = await extractRequestMeta();
    const updated = await AdminFinanceService.processRefundDecision(
      orderId,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ order: updated });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/refunds/[orderId]');
  }
}
