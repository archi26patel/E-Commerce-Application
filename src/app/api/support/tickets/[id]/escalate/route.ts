import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { escalateTicketSchema } from '@/schemas/support';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('support.manage');
    const { id } = await params;
    const body = await parseJsonBody(request, escalateTicketSchema);
    const escalation = await SupportService.escalateTicket(actor, id, body);
    return created({ escalation });
  } catch (error) {
    return handleApiError(error, 'POST /api/support/tickets/[id]/escalate');
  }
}
