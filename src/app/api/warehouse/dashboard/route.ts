import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const actor = await requirePermission('warehouse.view');
    const whOverride = request.nextUrl.searchParams.get('warehouseId') ?? undefined;
    const data = await WarehouseService.getDashboardData(actor.id, whOverride);
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/warehouse/dashboard');
  }
}
