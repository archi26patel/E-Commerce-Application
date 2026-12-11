import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { adminGenerateSettlementSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('settlement.manage');
    const data = await AdminFinanceService.listSettlements();
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/settlements');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('settlement.manage');
    const body = await parseJsonBody(request, adminGenerateSettlementSchema);
    const meta = await extractRequestMeta();
    const settlements = await AdminFinanceService.generateSettlements(
      { id: actor.id, role: actor.activeRole, ...meta },
      body.sellerId
    );
    return created({ settlements });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/settlements');
  }
}
