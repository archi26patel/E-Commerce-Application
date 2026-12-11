import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { adminSystemSettingsSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('settings.manage');
    const settings = await AdminGovernanceService.getSystemSettings();
    return ok({ settings });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/settings');
  }
}

export async function PUT(request: Request) {
  try {
    const actor = await requirePermission('settings.manage');
    const body = await parseJsonBody(request, adminSystemSettingsSchema);
    const meta = await extractRequestMeta();
    const settings = await AdminGovernanceService.updateSystemSettings(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ settings });
  } catch (error) {
    return handleApiError(error, 'PUT /api/admin/settings');
  }
}
