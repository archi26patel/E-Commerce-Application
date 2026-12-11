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
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export interface StorageLocationRow {
  id: string;
  binCode: string;
  zone: string;
  aisle: string;
  rack: string;
  shelf: string;
  isActive: boolean;
  _count?: { inventories: number };
}

export function WarehouseLocationsClient({
  warehouseName,
  warehouseCode,
  initialLocations,
}: {
  warehouseName: string;
  warehouseCode: string;
  initialLocations: StorageLocationRow[];
}) {
  const [locations, setLocations] = useState(initialLocations);
  const [binCode, setBinCode] = useState('');
  const [zone, setZone] = useState<'AMBIENT' | 'CHILLED' | 'FROZEN' | 'HAZMAT'>('AMBIENT');
  const [aisle, setAisle] = useState('A1');
  const [rack, setRack] = useState('R2');
  const [shelf, setShelf] = useState('S1');
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ location: StorageLocationRow }>('/api/warehouse/locations', {
        method: 'POST',
        body: JSON.stringify({ binCode, zone, aisle, rack, shelf }),
      });
      setLocations((prev) => [...prev, { ...res.location, _count: { inventories: 0 } }]);
      setBinCode('');
      toast.success('Storage bin created');
    } catch (err) {
      toast.error('Failed to add bin', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Storage Bins & Zones</h1>
        <p className="text-sm text-muted-foreground">
          {warehouseName} (<span className="font-mono">{warehouseCode}</span>)
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Storage Bin</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1">
              <Label>Bin Code</Label>
              <Input
                value={binCode}
                onChange={(e) => setBinCode(e.target.value.toUpperCase())}
                placeholder="A2-04"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Temperature Zone</Label>
              <select
                value={zone}
                onChange={(e) =>
                  setZone(e.target.value as 'AMBIENT' | 'CHILLED' | 'FROZEN' | 'HAZMAT')
                }
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="AMBIENT">AMBIENT</option>
                <option value="CHILLED">CHILLED</option>
                <option value="FROZEN">FROZEN</option>
                <option value="HAZMAT">HAZMAT</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Aisle</Label>
              <Input value={aisle} onChange={(e) => setAisle(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Rack</Label>
              <Input value={rack} onChange={(e) => setRack(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Shelf</Label>
              <Input value={shelf} onChange={(e) => setShelf(e.target.value)} required />
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={saving} className="w-full">
                <Plus className="mr-1 h-4 w-4" /> Add Bin
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{locations.length} Configured Bins</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bin Code</TableHead>
                <TableHead>Zone</TableHead>
                <TableHead>Aisle / Rack / Shelf</TableHead>
                <TableHead className="text-right">Assigned SKUs</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {locations.map((loc) => (
                <TableRow key={loc.id}>
                  <TableCell className="font-mono font-bold text-primary">{loc.binCode}</TableCell>
                  <TableCell className="text-xs font-medium">{loc.zone}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {loc.aisle} / {loc.rack} / {loc.shelf}
                  </TableCell>
                  <TableCell className="text-right">{loc._count?.inventories ?? 0}</TableCell>
                  <TableCell>
                    <StatusBadge status={loc.isActive ? 'ACTIVE' : 'INACTIVE'} />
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
