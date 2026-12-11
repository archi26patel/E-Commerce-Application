'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/shared/toast';

export default function SellerInventoryPage() {
  const queryClient = useQueryClient();
  const [deltas, setDeltas] = useState<Record<string, number>>({});

  const { data } = useQuery({
    queryKey: ['seller', 'inventory'],
    queryFn: async () => {
      const res = await fetch('/api/sellers/me/inventory');
      const json = await res.json();
      return json.data?.inventory ?? [];
    },
  });

  async function applyDelta(warehouseId: string, variantId: string, key: string) {
    const delta = deltas[key] ?? 0;
    if (!delta) return;
    const res = await fetch('/api/sellers/me/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ warehouseId, variantId, quantityDelta: delta }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      toast.error(json.error?.message ?? 'Stock update failed');
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['seller', 'inventory'] });
    toast.success('Warehouse stock updated');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Seller Warehouse Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Adjust available stock per dark store (negative stock is strictly blocked).
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/seller/warehouses">Manage Dark Store Links</Link>
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Product / SKU</TableHead>
            <TableHead>Dark Store</TableHead>
            <TableHead>Available</TableHead>
            <TableHead>Reserved</TableHead>
            <TableHead>Adjust (+/-)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(data ?? []).map(
            (row: {
              id: string;
              warehouseId: string;
              variantId: string;
              sku: string;
              productName: string;
              variantTitle: string;
              warehouseName: string;
              availableQuantity: number;
              reservedQuantity: number;
              reorderLevel: number;
            }) => (
              <TableRow key={row.id}>
                <TableCell>
                  <p className="font-semibold">{row.productName}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {row.sku} • {row.variantTitle}
                  </p>
                </TableCell>
                <TableCell>{row.warehouseName}</TableCell>
                <TableCell>
                  <Badge
                    variant={row.availableQuantity <= row.reorderLevel ? 'warning' : 'success'}
                  >
                    {row.availableQuantity}
                  </Badge>
                </TableCell>
                <TableCell className="tabular-nums">{row.reservedQuantity}</TableCell>
                <TableCell className="flex items-center gap-2">
                  <Input
                    type="number"
                    className="w-24"
                    placeholder="+10"
                    value={deltas[row.id] ?? ''}
                    onChange={(e) => setDeltas({ ...deltas, [row.id]: Number(e.target.value) })}
                  />
                  <Button
                    size="sm"
                    onClick={() => void applyDelta(row.warehouseId, row.variantId, row.id)}
                  >
                    Apply
                  </Button>
                </TableCell>
              </TableRow>
            )
          )}
        </TableBody>
      </Table>
    </div>
  );
}
