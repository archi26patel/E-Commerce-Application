'use client';

import { useState } from 'react';
import Link from 'next/link';
import { StatusBadge } from '@/components/shared/status-badge';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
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
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface RefundQueueRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  totalAmount: number;
  placedAt: string;
}

export function RefundsClient({ initialQueue }: { initialQueue: RefundQueueRow[] }) {
  const [queue, setQueue] = useState(initialQueue);
  const [confirmTarget, setConfirmTarget] = useState<{
    order: RefundQueueRow;
    action: 'APPROVE_REFUND' | 'REJECT_REFUND';
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitDecision() {
    if (!confirmTarget) return;
    setBusy(true);
    try {
      await adminRequest(`/api/admin/refunds/${confirmTarget.order.id}`, {
        method: 'POST',
        body: JSON.stringify({
          action: confirmTarget.action,
          remarks:
            confirmTarget.action === 'APPROVE_REFUND'
              ? 'Approved by admin refund governance'
              : 'Refund claim rejected after verification',
        }),
      });
      setQueue((prev) =>
        prev.map((row) =>
          row.id === confirmTarget.order.id
            ? {
                ...row,
                orderStatus:
                  confirmTarget.action === 'APPROVE_REFUND' ? 'REFUNDED' : 'DELIVERED',
                paymentStatus:
                  confirmTarget.action === 'APPROVE_REFUND' ? 'REFUNDED' : row.paymentStatus,
              }
            : row
        )
      );
      toast.success(
        confirmTarget.action === 'APPROVE_REFUND' ? 'Refund approved' : 'Refund rejected'
      );
      setConfirmTarget(null);
    } catch (err) {
      toast.error('Refund update failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Refund Governance Queue</h1>
        <p className="text-sm text-muted-foreground">
          Review refund/return requests with double confirmation and audit logging
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{queue.length} Refund / Cancellation Claims</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {queue.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No pending refund or return claims at the moment.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Order Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queue.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      <Link href={`/admin/orders/${row.id}`} className="hover:underline">
                        {row.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p>{row.customerName}</p>
                      <p className="text-muted-foreground">{row.customerPhone}</p>
                    </TableCell>
                    <TableCell className="text-xs">{row.paymentMethod}</TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatINR(row.totalAmount, false)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.orderStatus} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatIndianDateTime(row.placedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      {row.orderStatus !== 'REFUNDED' && (
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              setConfirmTarget({ order: row, action: 'APPROVE_REFUND' })
                            }
                          >
                            Approve Refund
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              setConfirmTarget({ order: row, action: 'REJECT_REFUND' })
                            }
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
        title={
          confirmTarget?.action === 'APPROVE_REFUND'
            ? `Approve Refund for ${confirmTarget?.order.orderNumber}?`
            : `Reject Refund for ${confirmTarget?.order.orderNumber}?`
        }
        description="This financial decision updates both order & payment state and writes an immutable audit log entry."
        variant={confirmTarget?.action === 'REJECT_REFUND' ? 'destructive' : 'default'}
        isLoading={busy}
        onConfirm={submitDecision}
      />
    </div>
  );
}
