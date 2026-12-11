import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, KeyRound, Truck } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { PostOrderService } from '@/modules/orders/post-order.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { LiveTrackerListener } from '@/components/shared/live-tracker-listener';
import { Button } from '@/components/ui/button';
import { formatIndianDateTime } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function CustomerOrderTrackingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePortalPageAccess(['CUSTOMER', 'SUPER_ADMIN', 'ADMIN'], '/auth/login');
  const { id } = await params;

  let order;
  try {
    order = await PostOrderService.getCustomerOrderDetail(user.id, id);
  } catch {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Track Order {order.orderNumber}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            <LiveTrackerListener channel={`order:${order.id}`} />
          </div>
        </div>
        <Button asChild variant="outline">
          <Link href={`/account/orders/${order.id}`}>Order Details</Link>
        </Button>
      </div>

      {order.fulfillmentOrders.map((c) => (
        <Card key={c.id}>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">
              {c.childOrderNumber} · {c.warehouse.name}
            </CardTitle>
            <StatusBadge status={c.status} />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {c.deliveryOtp && c.status !== 'DELIVERED' && c.status !== 'CANCELLED' && (
              <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 p-3">
                <span className="flex items-center gap-2 font-semibold">
                  <KeyRound className="h-4 w-4 text-primary" /> Share Delivery Handover PIN with Rider:
                </span>
                <span className="font-mono text-lg font-extrabold tracking-widest text-primary">
                  {c.deliveryOtp}
                </span>
              </div>
            )}
            {c.deliveryPartner && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Truck className="h-4 w-4 text-primary" />
                Partner: <strong>{c.deliveryPartner.name}</strong> ({c.deliveryPartner.phone}) ·{' '}
                {c.deliveryPartner.vehicleType} {c.deliveryPartner.vehicleNumber ?? ''}
              </p>
            )}
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Live Fulfillment Timeline</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {order.statusHistory.map((step) => (
            <div key={step.id} className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="text-sm font-bold">{step.toStatus.replaceAll('_', ' ')}</p>
                {step.notes && <p className="text-xs text-muted-foreground">{step.notes}</p>}
                <p className="text-[11px] text-muted-foreground">
                  {formatIndianDateTime(step.createdAt)}
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
