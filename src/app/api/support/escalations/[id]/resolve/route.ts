import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { resolveEscalationSchema } from '@/schemas/support';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('support.manage');
    const { id } = await params;
    const body = await parseJsonBody(request, resolveEscalationSchema);
    const escalation = await SupportService.resolveEscalation(actor, id, body.resolutionNotes);
    return ok({ escalation });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/support/escalations/[id]/resolve');
  }
}
