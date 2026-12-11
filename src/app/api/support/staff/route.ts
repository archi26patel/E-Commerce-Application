import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('support.manage');
    const agents = await SupportService.listSupportAgents();
    return ok({ agents });
  } catch (error) {
    return handleApiError(error, 'GET /api/support/staff');
  }
}
