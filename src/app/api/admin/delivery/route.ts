import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('delivery.manage');
    const data = await AdminOperationsService.getDeliveryOverview();
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/delivery');
  }
}
