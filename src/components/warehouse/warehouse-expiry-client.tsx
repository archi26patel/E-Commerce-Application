'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Badge } from '@/components/ui/badge';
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
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export interface BatchRow {
  id: string;
  batchNumber: string;
  sku: string;
  productName: string;
  sellerName: string;
  mfgDate: string | null;
  expiryDate: string | null;
  daysLeft: number | null;
  quantityReceived: number;
  quantityRemaining: number;
  isExpiredWriteOff: boolean;
}

export function WarehouseExpiryClient({ initialBatches }: { initialBatches: BatchRow[] }) {
  const [batches, setBatches] = useState(initialBatches);
  const [tab, setTab] = useState<'ALL' | 'EXPIRED' | 'SOON'>('ALL');
  const [writeOffTarget, setWriteOffTarget] = useState<BatchRow | null>(null);
  const [busy, setBusy] = useState(false);

  const visible = batches.filter((b) => {
    if (tab === 'EXPIRED') return b.daysLeft !== null && b.daysLeft <= 0;
    if (tab === 'SOON') return b.daysLeft !== null && b.daysLeft > 0 && b.daysLeft <= 14;
    return true;
  });

  async function confirmWriteOff() {
    if (!writeOffTarget) return;
    setBusy(true);
    try {
      await apiRequest('/api/warehouse/batches', {
        method: 'POST',
        body: JSON.stringify({
          batchId: writeOffTarget.id,
          reason: 'Expired batch written off in dark store',
        }),
      });
      setBatches((prev) =>
        prev.map((b) =>
          b.id === writeOffTarget.id ? { ...b, isExpiredWriteOff: true, quantityRemaining: 0 } : b
        )
      );
      toast.success('Expired batch written off');
      setWriteOffTarget(null);
    } catch (err) {
      toast.error('Write-off failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">FEFO Batch & Expiry Tracking</h1>
          <p className="text-sm text-muted-foreground">
            Monitor perishable shelf life, write off expired batches, and prioritize earliest expiry first
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'ALL' ? 'default' : 'outline'} onClick={() => setTab('ALL')}>
            All Batches
          </Button>
          <Button size="sm" variant={tab === 'SOON' ? 'default' : 'outline'} onClick={() => setTab('SOON')}>
            Expiring &le; 14d
          </Button>
          <Button
            size="sm"
            variant={tab === 'EXPIRED' ? 'default' : 'outline'}
            onClick={() => setTab('EXPIRED')}
          >
            Expired
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{visible.length} Stock Batches</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch #</TableHead>
                <TableHead>SKU / Product</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Shelf Status</TableHead>
                <TableHead className="text-right">Remaining / Recv</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="font-mono text-xs font-semibold">{b.batchNumber}</TableCell>
                  <TableCell>
                    <p className="font-medium">{b.productName}</p>
                    <p className="font-mono text-xs text-muted-foreground">{b.sku}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{b.expiryDate ?? 'Non-expiring'}</TableCell>
                  <TableCell>
                    {b.isExpiredWriteOff ? (
                      <Badge variant="outline">WRITTEN OFF</Badge>
                    ) : b.daysLeft !== null && b.daysLeft <= 0 ? (
                      <Badge variant="destructive">EXPIRED ({b.daysLeft}d)</Badge>
                    ) : b.daysLeft !== null && b.daysLeft <= 14 ? (
                      <Badge className="bg-amber-500/20 text-amber-700">{b.daysLeft}d left</Badge>
                    ) : (
                      <Badge variant="outline">FRESH</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <strong>{b.quantityRemaining}</strong> / {b.quantityReceived}
                  </TableCell>
                  <TableCell className="text-right">
                    {!b.isExpiredWriteOff && b.quantityRemaining > 0 && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setWriteOffTarget(b)}
                      >
                        Write Off
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!writeOffTarget}
        onOpenChange={(open) => !open && setWriteOffTarget(null)}
        title={`Write off Batch ${writeOffTarget?.batchNumber}?`}
        description="This deducts remaining units from available stock and moves them to expired shrinkage."
        variant="destructive"
        isLoading={busy}
        onConfirm={confirmWriteOff}
      />
    </div>
  );
}
