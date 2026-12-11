'use client';

import { useState } from 'react';
import { ArrowRightLeft, Plus } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatIndianDateTime } from '@/utils/format';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export interface TransferRow {
  id: string;
  transferNumber: string;
  status: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  fromWarehouse: { id: string; code: string; name: string };
  toWarehouse: { id: string; code: string; name: string };
  items: Array<{
    id: string;
    quantity: number;
    variant: { sku: string; product: { name: string } };
  }>;
  createdAt: string;
}

export function WarehouseTransfersClient({
  currentWarehouseId,
  otherWarehouses,
  inventoryOptions,
  initialTransfers,
}: {
  currentWarehouseId: string;
  otherWarehouses: Array<{ id: string; code: string; name: string; city: string }>;
  inventoryOptions: Array<{
    variantId: string;
    sellerId: string;
    sku: string;
    productName: string;
    availableQuantity: number;
  }>;
  initialTransfers: TransferRow[];
}) {
  const [transfers, setTransfers] = useState(initialTransfers);
  const [toWarehouseId, setToWarehouseId] = useState(otherWarehouses[0]?.id ?? '');
  const [selectedSkuIdx, setSelectedSkuIdx] = useState(0);
  const [quantity, setQuantity] = useState('5');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const res = await apiRequest<{ transfers: TransferRow[] }>('/api/warehouse/transfers');
    setTransfers(res.transfers);
  }

  async function createTransfer(e: React.FormEvent) {
    e.preventDefault();
    const chosen = inventoryOptions[selectedSkuIdx];
    if (!chosen || !toWarehouseId) return;
    setBusy(true);
    try {
      await apiRequest('/api/warehouse/transfers', {
        method: 'POST',
        body: JSON.stringify({
          toWarehouseId,
          variantId: chosen.variantId,
          sellerId: chosen.sellerId,
          quantity: Number(quantity),
        }),
      });
      await refresh();
      toast.success('Draft stock transfer created');
    } catch (err) {
      toast.error('Transfer failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function triggerAction(id: string, action: 'DISPATCH' | 'RECEIVE' | 'CANCEL') {
    setBusy(true);
    try {
      await apiRequest(`/api/warehouse/transfers/${id}/action`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      await refresh();
      toast.success(`Transfer ${action}`);
    } catch (err) {
      toast.error('Action failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Inter-Warehouse Stock Transfers</h1>
        <p className="text-sm text-muted-foreground">
          Rebalance stock across dark stores with two-phase dispatch & receipt movements
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ArrowRightLeft className="h-4 w-4 text-primary" /> Initiate Transfer
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createTransfer} className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>Destination Dark Store</Label>
              <select
                value={toWarehouseId}
                onChange={(e) => setToWarehouseId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {otherWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.city}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>SKU (Available Qty)</Label>
              <select
                value={selectedSkuIdx}
                onChange={(e) => setSelectedSkuIdx(Number(e.target.value))}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {inventoryOptions.map((opt, idx) => (
                  <option key={`${opt.variantId}-${opt.sellerId}`} value={idx}>
                    {opt.sku} — {opt.productName} ({opt.availableQuantity})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Transfer Qty</Label>
              <Input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={busy} className="w-full">
                <Plus className="mr-1 h-4 w-4" /> Create Draft
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{transfers.length} Transfers</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transfer #</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Workflow</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfers.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {t.transferNumber}
                  </TableCell>
                  <TableCell className="text-xs">
                    {t.fromWarehouse.code} → {t.toWarehouse.code}
                  </TableCell>
                  <TableCell className="text-xs">
                    {t.items.map((i) => `${i.variant.sku} × ${i.quantity}`).join(', ')}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={t.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(t.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {t.status === 'DRAFT' && t.fromWarehouseId === currentWarehouseId && (
                        <>
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => triggerAction(t.id, 'DISPATCH')}
                          >
                            Dispatch
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => triggerAction(t.id, 'CANCEL')}
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                      {t.status === 'DISPATCHED' && t.toWarehouseId === currentWarehouseId && (
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() => triggerAction(t.id, 'RECEIVE')}
                        >
                          Receive Stock
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
