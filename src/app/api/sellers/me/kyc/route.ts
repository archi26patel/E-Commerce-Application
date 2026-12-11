import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { submitSellerKycSchema } from '@/schemas/seller';

export async function POST(request: Request) {
  try {
    const actor = await requireRole(['SELLER']);
    const body = await parseJsonBody(request, submitSellerKycSchema);
    const meta = await extractRequestMeta();
    const profile = await SellerService.submitKycDocuments(actor.id, body, meta);
    return ok({ profile });
  } catch (error) {
    return handleApiError(error, 'POST /api/sellers/me/kyc');
  }
}
