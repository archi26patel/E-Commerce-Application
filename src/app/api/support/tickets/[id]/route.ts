import { handleApiError, ok } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await params;
    const ticket = await SupportService.getTicketDetail(actor, id);
    return ok({ ticket });
  } catch (error) {
    return handleApiError(error, 'GET /api/support/tickets/[id]');
  }
}
