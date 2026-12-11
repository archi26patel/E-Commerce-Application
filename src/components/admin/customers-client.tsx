'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search, ShieldAlert, ShieldCheck } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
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

export interface CustomerRow {
  id: string;
  email: string | null;
  phone: string;
  status: string;
  isPhoneVerified: boolean;
  isEmailVerified: boolean;
  fullName: string;
  createdAt: string;
  orderCount: number;
  addressCount: number;
  reviewCount: number;
  totalSpend: number;
}

export function CustomersClient({ initialCustomers }: { initialCustomers: CustomerRow[] }) {
  const [customers, setCustomers] = useState(initialCustomers);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = customers.filter((c) => {
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.fullName.toLowerCase().includes(q) ||
      (c.email?.toLowerCase().includes(q) ?? false) ||
      c.phone.includes(q);
    return matchesStatus && matchesQuery;
  });

  async function submitStatusChange() {
    if (!selected) return;
    const targetStatus = selected.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setSaving(true);
    try {
      await adminRequest(`/api/admin/customers/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: targetStatus, reason }),
      });
      setCustomers((prev) =>
        prev.map((c) => (c.id === selected.id ? { ...c, status: targetStatus } : c))
      );
      toast.success(`Customer marked ${targetStatus}`);
      setSelected(null);
      setReason('');
    } catch (err) {
      toast.error('Failed to update customer', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Customer Directory</h1>
          <p className="text-sm text-muted-foreground">
            Verify accounts, review spend/orders, and enforce account governance
          </p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{filtered.length} Customers</CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, phone, email..."
                className="w-60 pl-9"
              />
            </div>
            {['ALL', 'ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED'].map((st) => (
              <Button
                key={st}
                size="sm"
                variant={statusFilter === st ? 'default' : 'outline'}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Verified</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="text-right">Total Spend</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link href={`/admin/customers/${c.id}`} className="font-semibold hover:underline">
                      {c.fullName}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs">
                    <div>{c.phone}</div>
                    <div className="text-muted-foreground">{c.email ?? '—'}</div>
                  </TableCell>
                  <TableCell className="text-xs">
                    {c.isPhoneVerified ? 'Phone Verified' : 'Unverified'}
                  </TableCell>
                  <TableCell className="text-right">{c.orderCount}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatINR(c.totalSpend, false)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={c.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(c.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/admin/customers/${c.id}`}>View</Link>
                      </Button>
                      <Button
                        size="sm"
                        variant={c.status === 'SUSPENDED' ? 'outline' : 'destructive'}
                        onClick={() => {
                          setSelected(c);
                          setReason('');
                        }}
                      >
                        {c.status === 'SUSPENDED' ? (
                          <><ShieldCheck className="mr-1 h-3.5 w-3.5" /> Activate</>
                        ) : (
                          <><ShieldAlert className="mr-1 h-3.5 w-3.5" /> Suspend</>
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selected?.status === 'SUSPENDED' ? 'Activate Customer Account' : 'Suspend Customer Account'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Account: <strong>{selected?.fullName}</strong> ({selected?.phone}). This action is
              recorded in the immutable audit log and revokes active sessions upon suspension.
            </p>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter governance reason (minimum 5 characters)..."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant={selected?.status === 'SUSPENDED' ? 'default' : 'destructive'}
              isLoading={saving}
              disabled={reason.trim().length < 5}
              onClick={submitStatusChange}
            >
              Confirm Action
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
