import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requirePermission('audit.view');
    const sp = request.nextUrl.searchParams;
    const logs = await AdminGovernanceService.listAuditLogs({
      resourceType: sp.get('resourceType') ?? undefined,
      action: sp.get('action') ?? undefined,
      limit: sp.get('limit') ? Number(sp.get('limit')) : 100,
    });
    return ok({ logs });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/audit-logs');
  }
}
