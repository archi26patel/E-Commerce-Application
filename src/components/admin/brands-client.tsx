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

export interface BrandRow {
  id: string;
  name: string;
  slug: string;
  isVerified: boolean;
  isActive: boolean;
  _count: { products: number };
}

export function BrandsClient({ initialBrands }: { initialBrands: BrandRow[] }) {
  const [brands, setBrands] = useState(initialBrands);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminRequest<{ brand: BrandRow }>('/api/admin/brands', {
        method: 'POST',
        body: JSON.stringify({
          name,
          slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
          isVerified: true,
          isActive: true,
        }),
      });
      setBrands((prev) => [...prev, { ...res.brand, _count: { products: 0 } }]);
      setName('');
      setSlug('');
      toast.success('Brand added');
    } catch (err) {
      toast.error('Failed to add brand', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleBrand(b: BrandRow) {
    try {
      await adminRequest(`/api/admin/brands/${b.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !b.isActive }),
      });
      setBrands((prev) => prev.map((x) => (x.id === b.id ? { ...x, isActive: !x.isActive } : x)));
      toast.success('Brand status updated');
    } catch (err) {
      toast.error('Update failed', (err as Error).message);
    }
  }

  async function deleteBrand(b: BrandRow) {
    try {
      await adminRequest(`/api/admin/brands/${b.id}`, { method: 'DELETE' });
      setBrands((prev) => prev.filter((x) => x.id !== b.id));
      toast.success('Brand deleted');
    } catch (err) {
      toast.error('Delete blocked', (err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Brand Registry</h1>
        <p className="text-sm text-muted-foreground">Manage verified marketplace brands</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Brand</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Brand Name</Label>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
                }}
                placeholder="Epigamia"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Slug</Label>
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} required />
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={saving} className="w-full">
                <Plus className="mr-1 h-4 w-4" /> Add Brand
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{brands.length} Brands</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Brand</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Verified</TableHead>
                <TableHead className="text-right">Products</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brands.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="font-semibold">{b.name}</TableCell>
                  <TableCell className="font-mono text-xs">{b.slug}</TableCell>
                  <TableCell>{b.isVerified ? 'Verified' : 'Unverified'}</TableCell>
                  <TableCell className="text-right">{b._count.products}</TableCell>
                  <TableCell>
                    <StatusBadge status={b.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => toggleBrand(b)}>
                        {b.isActive ? 'Disable' : 'Enable'}
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => deleteBrand(b)}>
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
