import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { assignWarehouseStaffSchema } from '@/schemas/warehouse';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requirePermission('warehouse.view');
    const data = await WarehouseService.listStaff(actor.id);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/warehouse/staff');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('warehouse.manage');
    const body = await parseJsonBody(request, assignWarehouseStaffSchema);
    const staff = await WarehouseService.assignStaff(actor.id, body);
    return created({ staff });
  } catch (error) {
    return handleApiError(error, 'POST /api/warehouse/staff');
  }
}
