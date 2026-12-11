'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckSquare, PackageCheck } from 'lucide-react';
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
import { formatINR } from '@/utils/format';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export interface FulfillmentOrderDetailData {
  id: string;
  childOrderNumber: string;
  parentOrderNumber: string;
  status: string;
  sellerName: string;
  totalAmount: number;
  items: Array<{
    id: string;
    sku: string;
    barcode: string | null;
    productName: string;
    variantTitle: string;
    quantity: number;
    binCode: string;
    lineTotal: number;
  }>;
}

export function WarehouseFulfillmentClient({
  order: initialOrder,
}: {
  order: FulfillmentOrderDetailData;
}) {
  const router = useRouter();
  const [order, setOrder] = useState(initialOrder);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const allChecked =
    order.items.length > 0 && checkedIds.length === order.items.length;

  function toggleItem(id: string) {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function transition(
    action: 'START_PICKING' | 'COMPLETE_PICKING' | 'MARK_PACKED' | 'READY_FOR_PICKUP'
  ) {
    setBusy(true);
    try {
      const res = await apiRequest<{ order: { status: string } }>(
        `/api/warehouse/orders/${order.id}/transition`,
        {
          method: 'POST',
          body: JSON.stringify({ action }),
        }
      );
      setOrder((prev) => ({ ...prev, status: res.order.status }));
      toast.success(`Consignment moved to ${res.order.status}`);
      router.refresh();
    } catch (err) {
      toast.error('Transition failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">
            Fulfillment {order.childOrderNumber}
          </h1>
          <p className="text-sm text-muted-foreground">
            Parent Order: {order.parentOrderNumber} · Seller: {order.sellerName} ·{' '}
            {formatINR(order.totalAmount)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Bin-Sorted Pick & Pack Checklist</CardTitle>
          <span className="text-xs text-muted-foreground">
            {checkedIds.length}/{order.items.length} scanned/verified
          </span>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pick Scan</TableHead>
                <TableHead>Bin</TableHead>
                <TableHead>SKU / Barcode</TableHead>
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Qty Needed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.items.map((item) => {
                const checked = checkedIds.includes(item.id);
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(item.id)}
                        className="h-4 w-4 rounded accent-primary"
                      />
                    </TableCell>
                    <TableCell className="font-mono font-bold text-primary">
                      {item.binCode}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      <p>{item.sku}</p>
                      {item.barcode && <p className="text-muted-foreground">{item.barcode}</p>}
                    </TableCell>
                    <TableCell>
                      {item.productName} ({item.variantTitle})
                    </TableCell>
                    <TableCell className="text-right font-bold">{item.quantity}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <div className="mt-6 flex flex-wrap gap-3">
            {['PLACED', 'CONFIRMED', 'PROCESSING'].includes(order.status) && (
              <Button isLoading={busy} onClick={() => transition('START_PICKING')}>
                <CheckSquare className="mr-1.5 h-4 w-4" /> Claim & Start Picking
              </Button>
            )}
            {order.status === 'PICKING' && (
              <Button
                isLoading={busy}
                disabled={!allChecked}
                onClick={() => transition('MARK_PACKED')}
              >
                <PackageCheck className="mr-1.5 h-4 w-4" /> Complete Pick & Seal Pack
              </Button>
            )}
            {order.status === 'PACKED' && (
              <Button isLoading={busy} onClick={() => transition('READY_FOR_PICKUP')}>
                Mark Ready for Rider Pickup
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
