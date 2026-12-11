import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireRole } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { sellerWarehouseToggleSchema } from '@/schemas/seller';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireRole(['SELLER']);
    const warehouses = await SellerService.listWarehousesAndAssociations(actor.id);
    return ok({ warehouses });
  } catch (error) {
    return handleApiError(error, 'GET /api/sellers/me/warehouses');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRole(['SELLER']);
    const body = await parseJsonBody(request, sellerWarehouseToggleSchema);
    const link = await SellerService.toggleWarehouseAssociation(
      actor.id,
      body.warehouseId,
      body.isActive
    );
    return ok({ association: link });
  } catch (error) {
    return handleApiError(error, 'POST /api/sellers/me/warehouses');
  }
}
