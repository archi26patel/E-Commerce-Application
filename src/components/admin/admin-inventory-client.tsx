'use client';

import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface AdminInventoryRow {
  id: string;
  warehouse: { id: string; code: string; name: string; city: string };
  seller: { id: string; sellerCode: string; storeName: string };
  sku: string;
  productName: string;
  variantTitle: string;
  binCode: string | null;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  damagedQuantity: number;
  expiredQuantity: number;
  reorderLevel: number;
  isLowStock: boolean;
}

export function AdminInventoryClient({ initialRows }: { initialRows: AdminInventoryRow[] }) {
  const [rows, setRows] = useState(initialRows);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [editing, setEditing] = useState<AdminInventoryRow | null>(null);
  const [delta, setDelta] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('10');
  const [binCode, setBinCode] = useState('');
  const [reason, setReason] = useState('Audit stock reconciliation');
  const [saving, setSaving] = useState(false);

  const visible = lowStockOnly ? rows.filter((r) => r.isLowStock) : rows;

  async function saveAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await adminRequest<{
        inventory: {
          availableQuantity: number;
          totalQuantity: number;
          reorderLevel: number;
          binCode: string | null;
        };
      }>('/api/admin/inventory', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: editing.id,
          availableDelta: Number(delta),
          reorderLevel: Number(reorderLevel),
          binCode: binCode || null,
          reason,
        }),
      });
      setRows((prev) =>
        prev.map((r) =>
          r.id === editing.id
            ? {
                ...r,
                availableQuantity: res.inventory.availableQuantity,
                totalQuantity: res.inventory.totalQuantity,
                reorderLevel: res.inventory.reorderLevel,
                binCode: res.inventory.binCode,
                isLowStock: res.inventory.availableQuantity <= res.inventory.reorderLevel,
              }
            : r
        )
      );
      toast.success('Inventory updated with audit log');
      setEditing(null);
    } catch (err) {
      toast.error('Adjustment failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Global Dark Store Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Monitor available, reserved, damaged stock across dark stores with atomic adjustments
          </p>
        </div>
        <Button
          size="sm"
          variant={lowStockOnly ? 'default' : 'outline'}
          onClick={() => setLowStockOnly(!lowStockOnly)}
        >
          {lowStockOnly ? 'Showing Low Stock Only' : 'Filter Low Stock'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{visible.length} Stock Records</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dark Store</TableHead>
                <TableHead>Product / SKU</TableHead>
                <TableHead>Seller</TableHead>
                <TableHead>Bin</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right">Reorder</TableHead>
                <TableHead className="text-right">Adjust</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="text-xs">
                    <p className="font-mono font-semibold">{r.warehouse.code}</p>
                    <p className="text-muted-foreground">{r.warehouse.city}</p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{r.productName}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {r.sku} ({r.variantTitle})
                    </p>
                  </TableCell>
                  <TableCell className="text-xs">{r.seller.storeName}</TableCell>
                  <TableCell className="font-mono text-xs">{r.binCode ?? '—'}</TableCell>
                  <TableCell className="text-right">
                    <span className="font-bold">{r.availableQuantity}</span>{' '}
                    {r.isLowStock && <Badge variant="destructive">LOW</Badge>}
                  </TableCell>
                  <TableCell className="text-right text-xs">{r.reservedQuantity}</TableCell>
                  <TableCell className="text-right text-xs">{r.reorderLevel}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(r);
                        setDelta('0');
                        setReorderLevel(String(r.reorderLevel));
                        setBinCode(r.binCode ?? '');
                      }}
                    >
                      <SlidersHorizontal className="mr-1 h-3.5 w-3.5" /> Adjust
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Stock — {editing?.sku}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveAdjustment} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Quantity Delta (+/-)</Label>
                <Input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label>Reorder Alert Threshold</Label>
                <Input
                  type="number"
                  min="0"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Storage Bin Code</Label>
              <Input value={binCode} onChange={(e) => setBinCode(e.target.value)} placeholder="A1-B2" />
            </div>
            <div className="space-y-1">
              <Label>Audit Reason</Label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={saving}>
                Save Adjustment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
