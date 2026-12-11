import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { adminMarkSettlementPaidSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('settlement.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminMarkSettlementPaidSchema);
    const meta = await extractRequestMeta();
    const settlement = await AdminFinanceService.updateSettlementStatus(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ settlement });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/settlements/[id]');
  }
}
