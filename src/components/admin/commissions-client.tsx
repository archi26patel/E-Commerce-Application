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
import { formatINR } from '@/utils/format';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface CommissionData {
  rules: Array<{
    id: string;
    scope: string;
    ruleType: string;
    percentageRate: number;
    fixedFee: number;
    isActive: boolean;
    seller: { id: string; sellerCode: string; storeName: string } | null;
    category: { id: string; name: string } | null;
  }>;
  sellers: Array<{ id: string; sellerCode: string; storeName: string }>;
  categories: Array<{ id: string; name: string }>;
}

export function CommissionsClient({ initialData }: { initialData: CommissionData }) {
  const [rules, setRules] = useState(initialData.rules);
  const [sellerId, setSellerId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [percentageRate, setPercentageRate] = useState('10');
  const [fixedFee, setFixedFee] = useState('0');
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminRequest('/api/admin/commissions', {
        method: 'POST',
        body: JSON.stringify({
          sellerId: sellerId || null,
          categoryId: categoryId || null,
          ruleType: Number(fixedFee) > 0 ? 'HYBRID' : 'PERCENTAGE',
          percentageRate: Number(percentageRate),
          fixedFee: Number(fixedFee),
          isActive: true,
        }),
      });
      const refreshed = await adminRequest<CommissionData>('/api/admin/commissions');
      setRules(refreshed.rules);
      toast.success('Commission rule saved');
    } catch (err) {
      toast.error('Failed to add rule', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleRule(id: string, currentActive: boolean) {
    try {
      await adminRequest(`/api/admin/commissions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !currentActive }),
      });
      setRules((prev) =>
        prev.map((r) => (r.id === id ? { ...r, isActive: !currentActive } : r))
      );
      toast.success('Rule status updated');
    } catch (err) {
      toast.error('Update failed', (err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Marketplace Commission Rules</h1>
        <p className="text-sm text-muted-foreground">
          Precedence: Seller+Category &gt; Seller-Specific &gt; Category Default &gt; Global Default
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configure Commission Rule</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <Label>Seller Scope (Optional)</Label>
              <select
                value={sellerId}
                onChange={(e) => setSellerId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="">All Sellers</option>
                {initialData.sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.storeName} ({s.sellerCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Category Scope (Optional)</Label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="">All Categories</option>
                {initialData.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Commission %</Label>
              <Input
                type="number"
                step="0.5"
                value={percentageRate}
                onChange={(e) => setPercentageRate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Fixed Fee (₹)</Label>
              <Input
                type="number"
                step="1"
                value={fixedFee}
                onChange={(e) => setFixedFee(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={saving} className="w-full">
                <Plus className="mr-1 h-4 w-4" /> Add Rule
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{rules.length} Active & Historical Rules</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Precedence Scope</TableHead>
                <TableHead>Seller</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Rate</TableHead>
                <TableHead>Fixed Fee</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs font-semibold">{r.scope}</TableCell>
                  <TableCell>{r.seller ? r.seller.storeName : 'Global'}</TableCell>
                  <TableCell>{r.category ? r.category.name : 'All Categories'}</TableCell>
                  <TableCell className="font-semibold">{r.percentageRate}%</TableCell>
                  <TableCell>{formatINR(r.fixedFee, false)}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleRule(r.id, r.isActive)}
                    >
                      {r.isActive ? 'Disable' : 'Activate'}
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
