import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
import { adminCouponSchema } from '@/schemas/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('coupon.manage');
    const coupons = await AdminFinanceService.listCoupons();
    return ok({ coupons });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/coupons');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('coupon.manage');
    const body = await parseJsonBody(request, adminCouponSchema);
    const meta = await extractRequestMeta();
    const coupon = await AdminFinanceService.createCoupon(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return created({ coupon });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/coupons');
  }
}
