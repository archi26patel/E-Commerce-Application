import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { adminNotificationTemplateSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('notification.manage');
    const templates = await AdminGovernanceService.getNotificationTemplates();
    return ok({ templates });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/notifications');
  }
}

export async function PUT(request: Request) {
  try {
    const actor = await requirePermission('notification.manage');
    const body = await parseJsonBody(request, adminNotificationTemplateSchema);
    const meta = await extractRequestMeta();
    const templates = await AdminGovernanceService.saveNotificationTemplates(
      { id: actor.id, role: actor.activeRole, ...meta },
      body.templates
    );
    return ok({ templates });
  } catch (error) {
    return handleApiError(error, 'PUT /api/admin/notifications');
  }
}
