import { created, handleApiError, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { ticketMessageSchema } from '@/schemas/support';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await params;
    const body = await parseJsonBody(request, ticketMessageSchema);
    const message = await SupportService.postMessage(actor, id, body);
    return created({ message });
  } catch (error) {
    return handleApiError(error, 'POST /api/support/tickets/[id]/messages');
  }
}
