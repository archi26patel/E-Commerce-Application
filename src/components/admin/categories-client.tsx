'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  defaultHsn: string | null;
  defaultGstRate: number;
  defaultCommissionPct: number;
  sortOrder: number;
  isActive: boolean;
  parent: { id: string; name: string } | null;
  _count: { products: number; children: number };
}

export function CategoriesClient({ initialCategories }: { initialCategories: CategoryRow[] }) {
  const [categories, setCategories] = useState(initialCategories);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [defaultHsn, setDefaultHsn] = useState('2106');
  const [defaultGstRate, setDefaultGstRate] = useState('5');
  const [defaultCommissionPct, setDefaultCommissionPct] = useState('10');
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminRequest<{ category: CategoryRow }>('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name,
          slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
          defaultHsn,
          defaultGstRate: Number(defaultGstRate),
          defaultCommissionPct: Number(defaultCommissionPct),
          sortOrder: categories.length + 1,
          isActive: true,
        }),
      });
      setCategories((prev) => [
        ...prev,
        {
          ...res.category,
          defaultGstRate: Number(defaultGstRate),
          defaultCommissionPct: Number(defaultCommissionPct),
          parent: null,
          _count: { products: 0, children: 0 },
        },
      ]);
      setName('');
      setSlug('');
      toast.success('Category created');
    } catch (err) {
      toast.error('Could not create category', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(cat: CategoryRow) {
    try {
      await adminRequest(`/api/admin/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, isActive: !c.isActive } : c))
      );
      toast.success('Category updated');
    } catch (err) {
      toast.error('Update failed', (err as Error).message);
    }
  }

  async function handleDelete(cat: CategoryRow) {
    try {
      await adminRequest(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      toast.success('Category deleted');
    } catch (err) {
      toast.error('Delete blocked', (err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Category Taxonomy & Tax Defaults</h1>
        <p className="text-sm text-muted-foreground">
          Configure product taxonomy, default HSN codes, GST slabs, and marketplace commission rates
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add New Category</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1">
              <Label>Name</Label>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slug) {
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
                  }
                }}
                placeholder="Cold Beverages"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Slug</Label>
              <Input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="cold-beverages"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Default HSN</Label>
              <Input value={defaultHsn} onChange={(e) => setDefaultHsn(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>GST %</Label>
              <Input
                type="number"
                step="0.5"
                value={defaultGstRate}
                onChange={(e) => setDefaultGstRate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Commission %</Label>
              <Input
                type="number"
                step="0.5"
                value={defaultCommissionPct}
                onChange={(e) => setDefaultCommissionPct(e.target.value)}
                required
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={saving} className="w-full">
                <Plus className="mr-1 h-4 w-4" /> Create
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{categories.length} Categories</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>HSN</TableHead>
                <TableHead>GST %</TableHead>
                <TableHead>Commission %</TableHead>
                <TableHead className="text-right">Products</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((cat) => (
                <TableRow key={cat.id}>
                  <TableCell className="font-semibold">{cat.name}</TableCell>
                  <TableCell className="font-mono text-xs">{cat.slug}</TableCell>
                  <TableCell className="font-mono text-xs">{cat.defaultHsn ?? '—'}</TableCell>
                  <TableCell>{cat.defaultGstRate}%</TableCell>
                  <TableCell>{cat.defaultCommissionPct}%</TableCell>
                  <TableCell className="text-right">{cat._count.products}</TableCell>
                  <TableCell>
                    <StatusBadge status={cat.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => toggleActive(cat)}>
                        {cat.isActive ? 'Disable' : 'Enable'}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(cat)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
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
