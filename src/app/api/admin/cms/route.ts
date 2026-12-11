import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { adminCmsBannerSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('cms.manage');
    const banners = await AdminGovernanceService.listCmsBanners();
    return ok({ banners });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/cms');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('cms.manage');
    const body = await parseJsonBody(request, adminCmsBannerSchema);
    const meta = await extractRequestMeta();
    const banner = await AdminGovernanceService.createCmsBanner(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return created({ banner });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/cms');
  }
}
