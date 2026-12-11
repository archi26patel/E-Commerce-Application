import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminSellersService } from '@/modules/admin/admin-sellers.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requirePermission('seller.view');
    const sp = request.nextUrl.searchParams;
    const sellers = await AdminSellersService.listSellers({
      status: sp.get('status') ?? undefined,
      kycStatus: sp.get('kycStatus') ?? undefined,
      query: sp.get('q') ?? undefined,
    });
    return ok({ sellers });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/sellers');
  }
}
