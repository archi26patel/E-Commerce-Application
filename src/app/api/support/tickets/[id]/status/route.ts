import { handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { updateTicketStatusSchema } from '@/schemas/support';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await params;
    const body = await parseJsonBody(request, updateTicketStatusSchema);
    const ticket = await SupportService.updateTicketStatus(actor, id, body);
    return ok({ ticket });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/support/tickets/[id]/status');
  }
}
