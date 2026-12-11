import { z } from 'zod';
import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';

const updateCouponSchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  discountValue: z.coerce.number().positive().optional(),
  maxDiscountAmount: z.coerce.number().positive().nullable().optional(),
  minOrderAmount: z.coerce.number().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('coupon.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, updateCouponSchema);
    const meta = await extractRequestMeta();
    const coupon = await AdminFinanceService.updateCoupon(
      id,
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return ok({ coupon });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/coupons/[id]');
  }
}
