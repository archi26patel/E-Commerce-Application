import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requirePermission('order.view');
    const sp = request.nextUrl.searchParams;
    const orders = await AdminOperationsService.listOrders({
      status: sp.get('status') ?? undefined,
      paymentStatus: sp.get('paymentStatus') ?? undefined,
      query: sp.get('q') ?? undefined,
    });
    return ok({ orders });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/orders');
  }
}
