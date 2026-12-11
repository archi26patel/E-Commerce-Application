import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission, requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { sellerStockUpdateSchema } from '@/schemas/seller';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireRole(['SELLER']);
    await requirePermission('inventory.view');
    const inventory = await SellerService.listMyInventory(actor.id);
    return ok({ inventory });
  } catch (error) {
    return handleApiError(error, 'GET /api/sellers/me/inventory');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRole(['SELLER']);
    await requirePermission('inventory.update');
    const body = await parseJsonBody(request, sellerStockUpdateSchema);
    const meta = await extractRequestMeta();
    const record = await SellerService.updateMyStock(actor.id, body, meta);
    return ok({ inventory: record });
  } catch (error) {
    return handleApiError(error, 'POST /api/sellers/me/inventory');
  }
}
