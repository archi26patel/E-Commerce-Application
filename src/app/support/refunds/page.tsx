import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { SupportTicketQueueClient } from '@/components/support/support-queue-client';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function SupportRefundsPage() {
  const actor = await requirePortalPageAccess(
    ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
    '/support/login'
  );
  const [report, refundTickets, agents] = await Promise.all([
    SupportService.getDashboardAndReports(),
    SupportService.listTickets(actor, { category: 'PAYMENT_REFUND' }),
    SupportService.listSupportAgents(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Refund Coordination</h1>
      <SupportTicketQueueClient
        title="Payment & Refund Tickets"
        initialTickets={refundTickets}
        agents={agents}
        emptyMessage="No open payment/refund tickets."
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Platform Refunds</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {report.refunds.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No refunds recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Order #</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Reason</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.refunds.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 font-mono font-bold">
                      <Link href={`/support/orders/${r.orderId}`} className="text-primary hover:underline">
                        {r.orderNumber}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 font-semibold">{formatINR(r.amountRupees)}</td>
                    <td className="py-2 pr-3">{r.reason}</td>
                    <td className="py-2 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">
                      {formatIndianDateTime(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
