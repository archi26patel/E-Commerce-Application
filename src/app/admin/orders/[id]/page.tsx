import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { AdminOrderStatusOverride } from '@/components/admin/admin-order-detail-client';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const { id } = await params;
  const order = await AdminOperationsService.getOrderDetail(id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-1 px-0">
            <Link href="/admin/orders">
              <ArrowLeft className="mr-1 h-4 w-4" /> All Orders
            </Link>
          </Button>
          <h1 className="font-display text-2xl font-extrabold">Order {order.orderNumber}</h1>
          <p className="text-sm text-muted-foreground">
            {order.user.profile?.fullName ?? 'Customer'} · {order.user.phone} ·{' '}
            {formatIndianDateTime(order.placedAt)}
          </p>
        </div>
        <div className="flex gap-2">
          <StatusBadge status={order.paymentStatus} />
          <StatusBadge status={order.status} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Delivery Address & Financial Totals</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {order.address && (
              <p className="rounded-xl bg-muted/40 p-3">
                <strong>{order.address.recipientName}</strong> ({order.address.phone})<br />
                {order.address.line1}, {order.address.city}, {order.address.state}{' '}
                {order.address.pincode}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <span>Subtotal</span>
              <span className="text-right font-semibold">{formatINR(order.subtotalAmount)}</span>
              <span>Discount</span>
              <span className="text-right font-semibold">-{formatINR(order.discountAmount)}</span>
              <span>Delivery + Handling</span>
              <span className="text-right font-semibold">
                {formatINR(order.deliveryFee + order.handlingFee)}
              </span>
              <span>GST Tax</span>
              <span className="text-right font-semibold">{formatINR(order.taxAmount)}</span>
              <span className="font-bold">Grand Total ({order.paymentMethod})</span>
              <span className="text-right font-bold">{formatINR(order.totalAmount)}</span>
            </div>
          </CardContent>
        </Card>

        <AdminOrderStatusOverride orderId={order.id} currentStatus={order.status} />
      </div>

      {order.fulfillmentOrders.map((fo) => (
        <Card key={fo.id}>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="font-mono text-sm">
                Child Consignment {fo.childOrderNumber}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {fo.warehouse.code} ({fo.warehouse.name}) · Seller: {fo.seller.storeName}
              </p>
            </div>
            <StatusBadge status={fo.status} />
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>HSN / GST</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fo.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs">{item.sku}</TableCell>
                    <TableCell>
                      {item.productName} ({item.variantTitle})
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {item.hsnCode} · {item.gstRate}%
                    </TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatINR(item.lineTotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
