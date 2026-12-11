import { NextRequest } from 'next/server';
import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { adminInventoryAdjustSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requirePermission('inventory.view');
    const sp = request.nextUrl.searchParams;
    const items = await AdminOperationsService.listInventory({
      warehouseId: sp.get('warehouseId') ?? undefined,
      lowStockOnly: sp.get('lowStock') === 'true',
    });
    return ok({ inventory: items });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/inventory');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('inventory.update');
    const body = await parseJsonBody(request, adminInventoryAdjustSchema);
    const meta = await extractRequestMeta();
    const updated = await AdminOperationsService.adjustInventory(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ inventory: updated });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/inventory');
  }
}
