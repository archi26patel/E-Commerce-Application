import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminSellersService } from '@/modules/admin/admin-sellers.service';
import { adminSellerKycReviewSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('seller.approve');
    const { id } = await context.params;
    const body = await parseJsonBody(request, adminSellerKycReviewSchema);
    const meta = await extractRequestMeta();
    const seller = await AdminSellersService.reviewKyc(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ seller });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/sellers/[id]/kyc');
  }
}
