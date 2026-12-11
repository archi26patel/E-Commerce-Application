import { handleApiError } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { InvoiceCommissionService } from '@/modules/finance/invoice-commission.service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const invoice = await InvoiceCommissionService.getInvoiceForViewer(id, {
      id: actor.id,
      roles: actor.roles,
    });
    const html = InvoiceCommissionService.renderInvoiceHtml(invoice);
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
      },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/invoices/[id]');
  }
}
