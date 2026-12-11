import { notFound } from 'next/navigation';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function SellerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const { id } = await params;
  const orders = await SellerService.listMyOrders(user.id);
  const order = orders.find((o) => o.id === id);
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{order.childOrderNumber}</h1>
          <p className="text-xs text-muted-foreground">
            Parent Order: {order.parentOrderNumber} • {order.warehouseName}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order Line Items</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <p className="font-semibold">{item.productName}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  {item.sku} • {item.variantTitle} × {item.quantity}
                </p>
              </div>
              <span className="font-bold tabular-nums">{formatINR(item.lineTotal)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
