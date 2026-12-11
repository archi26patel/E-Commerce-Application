import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { createTicketSchema } from '@/schemas/support';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const actor = await requireAuth();
    const url = new URL(request.url);
    const tickets = await SupportService.listTickets(actor, {
      status: url.searchParams.get('status') ?? undefined,
      priority: url.searchParams.get('priority') ?? undefined,
      category: url.searchParams.get('category') ?? undefined,
      assigned: (url.searchParams.get('assigned') as 'me' | 'unassigned' | 'all') ?? undefined,
      q: url.searchParams.get('q') ?? undefined,
    });
    return ok({ tickets });
  } catch (error) {
    return handleApiError(error, 'GET /api/support/tickets');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();
    const body = await parseJsonBody(request, createTicketSchema);
    const ticket = await SupportService.createTicket(actor, body);
    return created({ ticket });
  } catch (error) {
    return handleApiError(error, 'POST /api/support/tickets');
  }
}
