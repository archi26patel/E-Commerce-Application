import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function SupportCustomerInspectorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePortalPageAccess(['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'], '/support/login');
  const { id } = await params;

  let customer;
  try {
    customer = await SupportService.getCustomerOverview(id);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">
            {customer.profile?.fullName ?? 'Customer Account'}
          </h1>
          <p className="text-xs text-muted-foreground">
            {customer.phone} {customer.email ? `· ${customer.email}` : ''} · {customer.status}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/support/tickets">Back to Queue</Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Orders</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {customer.orders.length === 0 ? (
              <p className="text-muted-foreground">No orders placed.</p>
            ) : (
              customer.orders.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between rounded-lg border border-border p-3"
                >
                  <div>
                    <Link
                      href={`/support/orders/${o.id}`}
                      className="font-mono font-bold text-primary hover:underline"
                    >
                      {o.orderNumber}
                    </Link>
                    <p className="text-[11px] text-muted-foreground">
                      {formatIndianDateTime(o.placedAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatINR(Number(o.totalAmount))}</p>
                    <StatusBadge status={o.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Support Ticket History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {customer.ticketsRaised.length === 0 ? (
              <p className="text-muted-foreground">No tickets opened.</p>
            ) : (
              customer.ticketsRaised.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-border p-3"
                >
                  <div>
                    <Link
                      href={`/support/tickets/${t.id}`}
                      className="font-mono font-bold text-primary hover:underline"
                    >
                      {t.ticketNumber}
                    </Link>
                    <p className="mt-0.5 font-medium">{t.subject}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
