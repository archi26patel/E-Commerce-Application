import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { adminCommissionRuleSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('commission.manage');
    const data = await AdminFinanceService.listCommissionRules();
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/commissions');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('commission.manage');
    const body = await parseJsonBody(request, adminCommissionRuleSchema);
    const meta = await extractRequestMeta();
    const rule = await AdminFinanceService.createCommissionRule(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return created({ rule });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/commissions');
  }
}
