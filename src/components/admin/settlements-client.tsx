'use client';

import { useState } from 'react';
import { Banknote, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { formatIndianDateTime, formatINR } from '@/utils/format';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface SettlementsData {
  settlements: Array<{
    id: string;
    settlementNumber: string;
    grossTotal: number;
    commissionTotal: number;
    netPayout: number;
    status: string;
    commissionCount: number;
    createdAt: string;
    seller: { id: string; sellerCode: string; storeName: string };
  }>;
  pendingAccruals: Array<{
    sellerId: string;
    count: number;
    grossAmount: number;
    commissionAmount: number;
    netPayable: number;
  }>;
  payouts: Array<{
    id: string;
    amount: number;
    utrNumber: string | null;
    bankAccountMasked: string;
    status: string;
    paidAt: string;
    seller: { storeName: string; sellerCode: string };
  }>;
}

export function SettlementsClient({ initialData }: { initialData: SettlementsData }) {
  const [data, setData] = useState(initialData);
  const [payTargetId, setPayTargetId] = useState<string | null>(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const next = await adminRequest<SettlementsData>('/api/admin/settlements');
    setData(next);
  }

  async function handleGenerateAll() {
    setBusy(true);
    try {
      await adminRequest('/api/admin/settlements', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      await refresh();
      toast.success('Settlement batches generated');
    } catch (err) {
      toast.error('Batch generation skipped', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function markPaid(e: React.FormEvent) {
    e.preventDefault();
    if (!payTargetId) return;
    setBusy(true);
    try {
      await adminRequest(`/api/admin/settlements/${payTargetId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'PAID', utrNumber }),
      });
      await refresh();
      toast.success('Payout recorded & settlement settled');
      setPayTargetId(null);
      setUtrNumber('');
    } catch (err) {
      toast.error('Could not mark paid', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Seller Settlements & Payouts</h1>
          <p className="text-sm text-muted-foreground">
            Batch accrued seller commissions into settlements and record bank UTR disbursements
          </p>
        </div>
        <Button onClick={handleGenerateAll} isLoading={busy}>
          <Banknote className="mr-1.5 h-4 w-4" /> Generate Batches ({data.pendingAccruals.length}{' '}
          Sellers Pending)
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Settlement Batches</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch #</TableHead>
                <TableHead>Seller</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="text-right">Gross ₹</TableHead>
                <TableHead className="text-right">Commission+GST ₹</TableHead>
                <TableHead className="text-right">Net Payout ₹</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.settlements.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {s.settlementNumber}
                  </TableCell>
                  <TableCell>{s.seller.storeName}</TableCell>
                  <TableCell className="text-right">{s.commissionCount}</TableCell>
                  <TableCell className="text-right">{formatINR(s.grossTotal, false)}</TableCell>
                  <TableCell className="text-right">
                    {formatINR(s.commissionTotal, false)}
                  </TableCell>
                  <TableCell className="text-right font-bold">
                    {formatINR(s.netPayout, false)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {s.status !== 'PAID' && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setPayTargetId(s.id);
                          setUtrNumber(`UTR${Date.now()}`);
                        }}
                      >
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Mark Paid
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Disbursement Payout History</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Seller</TableHead>
                <TableHead>UTR Number</TableHead>
                <TableHead>Bank Account</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Paid At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.payouts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.seller.storeName}</TableCell>
                  <TableCell className="font-mono text-xs">{p.utrNumber ?? '—'}</TableCell>
                  <TableCell className="font-mono text-xs">{p.bankAccountMasked}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatINR(p.amount, false)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(p.paidAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!payTargetId} onOpenChange={(open) => !open && setPayTargetId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Bank Payout UTR</DialogTitle>
          </DialogHeader>
          <form onSubmit={markPaid} className="space-y-3">
            <div className="space-y-1">
              <Label>Bank UTR / IMPS Reference Number</Label>
              <Input
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                minLength={6}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayTargetId(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={busy}>
                Confirm Payout
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
