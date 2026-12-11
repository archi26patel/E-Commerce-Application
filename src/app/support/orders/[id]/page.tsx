import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function SupportOrderInspectorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePortalPageAccess(['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'], '/support/login');
  const { id } = await params;

  let order;
  try {
    order = await SupportService.getOrderOverview(id);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{order.orderNumber}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <StatusBadge status={order.status} />
            <span>Total {formatINR(Number(order.totalAmount))}</span>
            <span>
              {order.paymentMethod} ({order.paymentStatus})
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/support/customers/${order.user.id}`}>Customer 360°</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/support/tickets">Tickets</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dark Store Consignments &amp; Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {order.fulfillmentOrders.map((fo) => (
              <div key={fo.id} className="rounded-lg border border-border p-3">
                <div className="flex justify-between font-mono font-bold">
                  <span>{fo.childOrderNumber}</span>
                  <StatusBadge status={fo.status} />
                </div>
                <p className="mt-1 text-muted-foreground">
                  Dark Store: {fo.warehouse.name} ({fo.warehouse.code}) · Seller:{' '}
                  {fo.seller.storeName}
                </p>
              </div>
            ))}
            <div className="divide-y divide-border pt-2">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between py-2">
                  <span>
                    {item.productName} ({item.variantTitle}) x {item.quantity}
                  </span>
                  <span className="font-semibold">{formatINR(Number(item.lineTotal))}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment, Refunds &amp; Linked Tickets</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {order.paymentTransactions.map((p) => (
              <div key={p.id} className="rounded border border-border p-2.5">
                <p className="font-mono font-semibold">
                  Order: {p.gatewayOrderId ?? 'COD'} · Payment: {p.gatewayPaymentId ?? 'N/A'}
                </p>
                <p className="text-muted-foreground">
                  {p.status} · {p.methodDetail ?? order.paymentMethod} ·{' '}
                  {formatIndianDateTime(p.createdAt)}
                </p>
              </div>
            ))}
            {order.supportTickets.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded border border-border p-2.5">
                <Link
                  href={`/support/tickets/${t.id}`}
                  className="font-mono font-bold text-primary hover:underline"
                >
                  {t.ticketNumber} · {t.subject}
                </Link>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
