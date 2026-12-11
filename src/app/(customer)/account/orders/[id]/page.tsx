import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { PostOrderService } from '@/modules/orders/post-order.service';
import { OrderActionsClient } from '@/components/storefront/order-actions-client';
import { RazorpayPayButton } from '@/components/storefront/razorpay-pay-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function CustomerOrderDetailPage({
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
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-muted-foreground">ORDER DETAILS</p>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold">{order.orderNumber}</h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Placed {formatIndianDateTime(order.placedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderActionsClient
            orderId={order.id}
            orderStatus={order.status}
            primaryChildId={order.fulfillmentOrders[0]?.id ?? null}
          />
          <Button asChild variant="outline" size="sm">
            <Link href={`/account/orders/${order.id}/tracking`}>Live Tracking</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/account/orders">All Orders</Link>
          </Button>
        </div>
      </div>

      {order.paymentMethod === 'RAZORPAY' && order.paymentStatus === 'PENDING' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Online Payment Required</CardTitle>
          </CardHeader>
          <CardContent>
            <RazorpayPayButton orderId={order.id} orderNumber={order.orderNumber} />
          </CardContent>
        </Card>
      )}

      {order.fulfillmentOrders.map((child) => (
        <Card key={child.id}>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="text-base">
                Consignment {child.childOrderNumber} · {child.warehouse.name}
              </CardTitle>
              <p className="text-xs text-muted-foreground">Seller: {child.seller.storeName}</p>
            </div>
            <div className="flex items-center gap-2">
              {child.invoice && (
                <Button asChild size="sm" variant="outline">
                  <a href={`/api/invoices/${child.invoice.id}`} target="_blank" rel="noreferrer">
                    Tax Invoice
                  </a>
                </Button>
              )}
              {child.deliveryOtp && child.status !== 'DELIVERED' && child.status !== 'CANCELLED' && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 font-mono text-xs font-bold text-primary">
                  <KeyRound className="h-3.5 w-3.5" /> PIN: {child.deliveryOtp}
                </span>
              )}
              <StatusBadge status={child.status} />
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {child.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.variantTitle} × {item.quantity} · HSN {item.hsnCode} · GST {item.gstRate}%
                  </p>
                </div>
                <span className="font-bold tabular-nums">{formatINR(item.lineTotal)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <div className="grid gap-6 md:grid-cols-2">
        {order.address && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Delivery Address</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              <p className="font-bold text-foreground">{order.address.recipientName}</p>
              <p>{order.address.line1}</p>
              <p>
                {order.address.city}, {order.address.state} - {order.address.pincode}
              </p>
              <p>Phone: {order.address.phone}</p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment &amp; Bill Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Method / State</span>
              <span className="font-semibold">
                {order.paymentMethod} ({order.paymentStatus})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatINR(order.subtotalAmount)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount</span>
                <span className="tabular-nums">-{formatINR(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Handling + Delivery</span>
              <span className="tabular-nums">
                {formatINR(order.deliveryFee + order.handlingFee)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Included GST</span>
              <span className="tabular-nums">{formatINR(order.taxAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-bold">
              <span>Total Paid</span>
              <span className="tabular-nums">{formatINR(order.totalAmount)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
