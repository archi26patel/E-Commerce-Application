import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const decideSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  notes: z.string().trim().max(400).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('support.manage');
    const { id } = await params;
    const body = await parseJsonBody(request, decideSchema);
    const cancellation = await SupportService.decideCancellation(
      actor,
      id,
      body.decision,
      body.notes
    );
    return ok({ cancellation });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/support/cancellations/[id]/decide');
  }
}
