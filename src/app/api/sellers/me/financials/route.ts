import { handleApiError, ok } from '@/lib/api-response';
import { requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireRole(['SELLER']);
    const financials = await SellerService.getFinancials(actor.id);
    return ok(financials);
  } catch (error) {
    return handleApiError(error, 'GET /api/sellers/me/financials');
  }
}
