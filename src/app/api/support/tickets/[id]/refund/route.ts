import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { ticketRefundSchema } from '@/schemas/support';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission('support.manage');
    const { id } = await params;
    const body = await parseJsonBody(request, ticketRefundSchema);
    const result = await SupportService.initiateTicketRefund(actor, id, body);
    return created(result);
  } catch (error) {
    return handleApiError(error, 'POST /api/support/tickets/[id]/refund');
  }
}
