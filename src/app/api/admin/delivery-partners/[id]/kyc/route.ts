import { z } from 'zod';
import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';

const kycReviewSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  remarks: z.string().trim().max(400).optional(),
});

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('delivery.manage');
    const { id } = await context.params;
    const body = await parseJsonBody(request, kycReviewSchema);
    const partner = await DeliveryService.approvePartnerKyc(
      id,
      { id: actor.id, role: actor.activeRole },
      body.decision,
      body.remarks
    );
    return ok({ partner });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/delivery-partners/[id]/kyc');
  }
}
