import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { assignTicketSchema } from '@/schemas/support';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('support.manage');
    const { id } = await params;
    const body = await parseJsonBody(request, assignTicketSchema);
    const ticket = await SupportService.assignTicket(actor, id, body);
    return ok({ ticket });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/support/tickets/[id]/assign');
  }
}
