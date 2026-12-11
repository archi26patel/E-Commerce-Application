import { handleApiError, ok } from '@/lib/api-response';
import { requirePermission } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';

export const dynamic = 'force-dynamic';

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  try {
    await requirePermission('support.manage');
    const url = new URL(request.url);
    const report = await SupportService.getDashboardAndReports();

    if (url.searchParams.get('format') === 'csv') {
      const headers = [
        'Ticket Number',
        'Subject',
        'Category',
        'Priority',
        'Status',
        'Customer',
        'Assignee',
        'Order Number',
        'SLA Breached',
        'Created At',
      ];
      const rows = report.tickets.map((t) =>
        [
          csvEscape(t.ticketNumber),
          csvEscape(t.subject),
          csvEscape(t.category),
          csvEscape(t.priority),
          csvEscape(t.status),
          csvEscape(t.customerName),
          csvEscape(t.assignedToName),
          csvEscape(t.orderNumber ?? ''),
          csvEscape(t.slaBreached ? 'YES' : 'NO'),
          csvEscape(t.createdAt),
        ].join(',')
      );
      const csv = [headers.join(','), ...rows].join('\n');
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="quickora-support-report.csv"',
        },
      });
    }

    return ok(report);
  } catch (error) {
    return handleApiError(error, 'GET /api/support/reports');
  }
}
