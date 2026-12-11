import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('payment.view');
    const data = await AdminFinanceService.listPaymentsAndRefunds();
    return ok(data);
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/payments');
  }
}
