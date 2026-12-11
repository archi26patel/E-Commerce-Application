'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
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
import { formatIndianDateTime, formatINR } from '@/utils/format';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface CouponRow {
  id: string;
  code: string;
  title: string;
  discountType: string;
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderAmount: number;
  usedCount: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export function CouponsClient({ initialCoupons }: { initialCoupons: CouponRow[] }) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FLAT'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('15');
  const [minOrderAmount, setMinOrderAmount] = useState('199');
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const now = new Date();
      const later = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const res = await adminRequest<{ coupon: CouponRow }>('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code,
          title,
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount),
          startsAt: now.toISOString(),
          endsAt: later.toISOString(),
          isActive: true,
        }),
      });
      setCoupons((prev) => [
        {
          ...res.coupon,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount),
          usedCount: 0,
        },
        ...prev,
      ]);
      setCode('');
      setTitle('');
      toast.success('Coupon created');
    } catch (err) {
      toast.error('Failed to create coupon', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleCoupon(c: CouponRow) {
    try {
      await adminRequest(`/api/admin/coupons/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      setCoupons((prev) =>
        prev.map((x) => (x.id === c.id ? { ...x, isActive: !x.isActive } : x))
      );
      toast.success('Coupon updated');
    } catch (err) {
      toast.error('Update failed', (err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Promotional Coupon Engine</h1>
        <p className="text-sm text-muted-foreground">
          Create percentage/flat coupons with minimum cart value guards and active toggles
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Campaign Coupon</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1">
              <Label>Coupon Code</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="SAVE15"
                required
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekend 15% Off"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Type</Label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'PERCENTAGE' | 'FLAT')}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="PERCENTAGE">PERCENTAGE (%)</option>
                <option value="FLAT">FLAT (₹)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Value / Min Order (₹)</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="Value"
                  required
                />
                <Input
                  type="number"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                  placeholder="Min"
                  required
                />
              </div>
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={saving} className="w-full">
                <Plus className="mr-1 h-4 w-4" /> Launch
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{coupons.length} Coupons</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Benefit</TableHead>
                <TableHead>Min Order</TableHead>
                <TableHead>Redemptions</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {coupons.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono font-bold text-primary">{c.code}</TableCell>
                  <TableCell>{c.title}</TableCell>
                  <TableCell>
                    {c.discountType === 'PERCENTAGE'
                      ? `${c.discountValue}%`
                      : formatINR(c.discountValue, false)}
                  </TableCell>
                  <TableCell>{formatINR(c.minOrderAmount, false)}</TableCell>
                  <TableCell>{c.usedCount}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(c.endsAt)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => toggleCoupon(c)}>
                      {c.isActive ? 'Disable' : 'Activate'}
                    </Button>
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
