import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { StatusBadge } from '@/components/shared/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function SellerReturnsPage() {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const orders = (await SellerService.listMyOrders(user.id)).filter(
    (o) => o.status === 'RETURN_REQUESTED' || o.status === 'RETURNED'
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Seller Returns ({orders.length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">No return requests for your products.</p>
        ) : (
          orders.map((o) => (
            <div key={o.id} className="flex items-center justify-between border-b pb-2 text-sm">
              <span className="font-mono font-semibold">{o.childOrderNumber}</span>
              <StatusBadge status={o.status} />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
