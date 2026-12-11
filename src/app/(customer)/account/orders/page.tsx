'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatIndianDateTime, formatINR } from '@/utils/format';

interface OrderListItem {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  itemCount: number;
  placedAt: string;
  fulfillmentOrders: Array<{
    id: string;
    childOrderNumber: string;
    status: string;
    warehouseName: string;
    sellerName: string;
  }>;
}

export default function CustomerOrdersPage() {
  const { data, isLoading } = useQuery<OrderListItem[]>({
    queryKey: ['customer', 'orders'],
    queryFn: async () => {
      const res = await fetch('/api/orders');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error('Failed to load orders');
      return json.data.orders;
    },
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">My Orders</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Track live dark-store deliveries, inspect GST breakdowns, and manage returns.
      </p>

      <div className="mt-6 space-y-4">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)
        ) : !data || data.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No orders yet"
            description="Your hyperlocal orders will appear here once placed."
            action={
              <Button asChild>
                <Link href="/products">Browse Storefront</Link>
              </Button>
            }
          />
        ) : (
          data.map((order) => (
            <Card key={order.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-bold">{order.orderNumber}</span>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Placed {formatIndianDateTime(order.placedAt)} • {order.itemCount} item(s) •{' '}
                    {order.paymentMethod}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Fulfilled by: {order.fulfillmentOrders.map((f) => f.warehouseName).join(', ')}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-display text-lg font-extrabold tabular-nums">
                    {formatINR(order.totalAmount)}
                  </span>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/account/orders/${order.id}`}>Details</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link href={`/account/orders/${order.id}/tracking`}>Track</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
