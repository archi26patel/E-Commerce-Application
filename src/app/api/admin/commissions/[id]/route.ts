import { z } from 'zod';
import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';

const toggleSchema = z.object({ isActive: z.boolean() });

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('commission.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, toggleSchema);
    const meta = await extractRequestMeta();
    const rule = await AdminFinanceService.toggleCommissionRule(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body.isActive
    );
    return ok({ rule });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/commissions/[id]');
  }
}
