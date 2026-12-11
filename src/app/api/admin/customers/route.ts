import { NextRequest } from 'next/server';
import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminUsersService } from '@/modules/admin/admin-users.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requirePermission('user.view');
    const sp = request.nextUrl.searchParams;
    const customers = await AdminUsersService.listCustomers({
      query: sp.get('q') ?? undefined,
      status: sp.get('status') ?? undefined,
    });
    return ok({ customers });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/customers');
  }
}
