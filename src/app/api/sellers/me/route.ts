import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { sellerBusinessProfileSchema } from '@/schemas/seller';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireRole(['SELLER']);
    const profile = await SellerService.getMyProfile(actor.id);
    return ok({ profile });
  } catch (error) {
    return handleApiError(error, 'GET /api/sellers/me');
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireRole(['SELLER']);
    const body = await parseJsonBody(request, sellerBusinessProfileSchema);
    const meta = await extractRequestMeta();
    const profile = await SellerService.upsertBusinessAndBank(actor.id, body, meta);
    return ok({ profile });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/sellers/me');
  }
}
