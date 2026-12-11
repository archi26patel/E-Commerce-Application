import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { adminGstSettingsSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('settings.manage');
    const config = await AdminFinanceService.getGstConfig();
    return ok({ config });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/gst');
  }
}

export async function PUT(request: Request) {
  try {
    const actor = await requirePermission('settings.manage');
    const body = await parseJsonBody(request, adminGstSettingsSchema);
    const meta = await extractRequestMeta();
    const config = await AdminFinanceService.updateGstConfig(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ config });
  } catch (error) {
    return handleApiError(error, 'PUT /api/admin/gst');
  }
}
