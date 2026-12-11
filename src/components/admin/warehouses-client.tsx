'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MapPin, Plus } from 'lucide-react';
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

export interface WarehouseRow {
  id: string;
  code: string;
  name: string;
  addressLine: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  latitude: number;
  longitude: number;
  serviceableRadiusKm: number;
  operatingOpenTime: string;
  operatingCloseTime: string;
  status: string;
  sellerCount: number;
  skuCount: number;
  orderCount: number;
  totalAvailable: number;
  lowStockSkus: number;
}

export function WarehousesClient({ initialWarehouses }: { initialWarehouses: WarehouseRow[] }) {
  const [warehouses, setWarehouses] = useState(initialWarehouses);
  const [form, setForm] = useState({
    code: '',
    name: '',
    addressLine: '',
    city: '',
    state: 'Maharashtra',
    stateCode: '27',
    pincode: '',
    latitude: '19.076',
    longitude: '72.8777',
    serviceableRadiusKm: '6',
  });
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminRequest<{ warehouse: WarehouseRow }>('/api/admin/warehouses', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          code: form.code.toUpperCase(),
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          serviceableRadiusKm: Number(form.serviceableRadiusKm),
          operatingOpenTime: '06:00',
          operatingCloseTime: '23:59',
          status: 'ACTIVE',
        }),
      });
      setWarehouses((prev) => [
        ...prev,
        {
          ...res.warehouse,
          sellerCount: 0,
          skuCount: 0,
          orderCount: 0,
          totalAvailable: 0,
          lowStockSkus: 0,
        },
      ]);
      setForm({
        code: '',
        name: '',
        addressLine: '',
        city: '',
        state: 'Maharashtra',
        stateCode: '27',
        pincode: '',
        latitude: '19.076',
        longitude: '72.8777',
        serviceableRadiusKm: '6',
      });
      toast.success('Dark store created');
    } catch (err) {
      toast.error('Failed to create warehouse', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(wh: WarehouseRow) {
    const nextStatus = wh.status === 'ACTIVE' ? 'MAINTENANCE' : 'ACTIVE';
    try {
      await adminRequest(`/api/admin/warehouses/${wh.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setWarehouses((prev) =>
        prev.map((w) => (w.id === wh.id ? { ...w, status: nextStatus } : w))
      );
      toast.success(`Warehouse set to ${nextStatus}`);
    } catch (err) {
      toast.error('Failed to update status', (err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Dark Store & Warehouse Network</h1>
        <p className="text-sm text-muted-foreground">
          Manage hyperlocal dark stores, geo-coordinates, serviceable radii, and stock health
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Provision Dark Store</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <Label>Code</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="WH-PUN-KTH"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Quickora Kothrud Hub"
                required
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Address Line</Label>
              <Input
                value={form.addressLine}
                onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
                placeholder="Plot 14, Paud Road"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>City</Label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Pune"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Pincode</Label>
              <Input
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                placeholder="411038"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Latitude</Label>
              <Input
                type="number"
                step="0.0001"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Longitude</Label>
              <Input
                type="number"
                step="0.0001"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Radius (km)</Label>
              <Input
                type="number"
                step="0.5"
                value={form.serviceableRadiusKm}
                onChange={(e) => setForm({ ...form, serviceableRadiusKm: e.target.value })}
                required
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={saving} className="w-full">
                <Plus className="mr-1 h-4 w-4" /> Create Hub
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{warehouses.length} Dark Stores</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Hub & Pincode</TableHead>
                <TableHead>Geo / Radius</TableHead>
                <TableHead className="text-right">SKUs / Available</TableHead>
                <TableHead className="text-right">Low Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {warehouses.map((wh) => (
                <TableRow key={wh.id}>
                  <TableCell className="font-mono text-xs font-semibold">{wh.code}</TableCell>
                  <TableCell>
                    <Link href={`/admin/warehouses/${wh.id}`} className="font-semibold hover:underline">
                      {wh.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {wh.city} · {wh.pincode}
                    </p>
                  </TableCell>
                  <TableCell className="text-xs">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      {wh.latitude.toFixed(3)}, {wh.longitude.toFixed(3)} ({wh.serviceableRadiusKm} km)
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    {wh.skuCount} SKUs / <strong>{wh.totalAvailable}</strong> units
                  </TableCell>
                  <TableCell className="text-right font-semibold text-amber-600">
                    {wh.lowStockSkus}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={wh.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/admin/warehouses/${wh.id}`}>Inspect</Link>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => toggleStatus(wh)}>
                        {wh.status === 'ACTIVE' ? 'Maintenance' : 'Activate'}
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
