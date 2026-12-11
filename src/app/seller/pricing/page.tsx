'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
import { toast } from '@/components/shared/toast';

export default function SellerPricingPage() {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Record<string, { mrp: number; sellingPrice: number }>>({});

  const { data } = useQuery({
    queryKey: ['seller', 'products'],
    queryFn: async () => {
      const res = await fetch('/api/sellers/me/products');
      const json = await res.json();
      return json.data?.products ?? [];
    },
  });

  async function saveRow(productId: string, variantId: string, mrp: number, sellingPrice: number) {
    const res = await fetch(`/api/sellers/me/products/${productId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variantId, mrp, sellingPrice }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      toast.error(json.error?.message ?? 'Invalid pricing');
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['seller', 'products'] });
    toast.success('Pricing updated');
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Pricing &amp; Offers Management</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Product / SKU</TableHead>
            <TableHead>MRP (₹)</TableHead>
            <TableHead>Selling Price (₹)</TableHead>
            <TableHead>Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(data ?? []).map(
            (p: {
              id: string;
              name: string;
              variants: Array<{ id: string; sku: string; mrp: number; sellingPrice: number }>;
            }) => {
              const v = p.variants[0];
              if (!v) return null;
              const current = edits[v.id] ?? { mrp: v.mrp, sellingPrice: v.sellingPrice };
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <p className="font-semibold">{p.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{v.sku}</p>
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      className="w-28"
                      value={current.mrp}
                      onChange={(e) =>
                        setEdits({ ...edits, [v.id]: { ...current, mrp: Number(e.target.value) } })
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      className="w-28"
                      value={current.sellingPrice}
                      onChange={(e) =>
                        setEdits({
                          ...edits,
                          [v.id]: { ...current, sellingPrice: Number(e.target.value) },
                        })
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      onClick={() => void saveRow(p.id, v.id, current.mrp, current.sellingPrice)}
                    >
                      Save
                    </Button>
                  </TableCell>
                </TableRow>
              );
            }
          )}
        </TableBody>
      </Table>
    </div>
  );
}
