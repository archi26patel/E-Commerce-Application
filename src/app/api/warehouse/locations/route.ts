import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { createWarehouseLocationSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requirePermission('warehouse.view');
    const data = await WarehouseService.listLocations(actor.id);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/warehouse/locations');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('warehouse.manage');
    const body = await parseJsonBody(request, createWarehouseLocationSchema);
    const location = await WarehouseService.createLocation(actor.id, body);
    return created({ location });
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/locations');
  }
}
