'use client';

import { useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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

export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  hsnCode: string;
  gstRate: number;
  approvalStatus: string;
  seller: { id: string; storeName: string; sellerCode: string };
  category: { id: string; name: string };
  variants: Array<{ id: string; sku: string; title: string; mrp: number; sellingPrice: number }>;
}

export function AdminProductsClient({
  initialProducts,
  defaultFilter = 'ALL',
}: {
  initialProducts: AdminProductRow[];
  defaultFilter?: string;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [statusFilter, setStatusFilter] = useState(defaultFilter);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = products.filter((p) => {
    const matchStatus = statusFilter === 'ALL' || p.approvalStatus === statusFilter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.seller.storeName.toLowerCase().includes(q) ||
      p.variants.some((v) => v.sku.toLowerCase().includes(q));
    return matchStatus && matchQuery;
  });

  async function moderate(productId: string, decision: 'APPROVED' | 'REJECTED') {
    const remarks =
      decision === 'APPROVED'
        ? 'Approved by admin catalog review'
        : 'Rejected due to catalog/pricing compliance';
    setBusyId(productId);
    try {
      await adminRequest(`/api/admin/products/${productId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ decision, remarks }),
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, approvalStatus: decision } : p))
      );
      toast.success(`Product ${decision}`);
    } catch (err) {
      toast.error('Moderation failed', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Catalog & SKU Approvals</h1>
          <p className="text-sm text-muted-foreground">
            Moderate seller SKUs, verify HSN & GST slabs before storefront exposure
          </p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{filtered.length} Products</CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search SKU, product, seller..."
                className="w-60 pl-9"
              />
            </div>
            {['ALL', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'].map((st) => (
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
                <TableHead>Product & SKU</TableHead>
                <TableHead>Seller</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>HSN / GST</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Moderation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => {
                const v = p.variants[0];
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <p className="font-semibold">{p.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{v?.sku ?? p.slug}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium">{p.seller.storeName}</p>
                      <p className="text-muted-foreground">{p.seller.sellerCode}</p>
                    </TableCell>
                    <TableCell className="text-xs">{p.category.name}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {p.hsnCode} · {p.gstRate}%
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      {v ? (
                        <>
                          <span className="font-semibold">{formatINR(v.sellingPrice, false)}</span>
                          <span className="ml-1 text-muted-foreground line-through">
                            {formatINR(v.mrp, false)}
                          </span>
                        </>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={p.approvalStatus} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === p.id || p.approvalStatus === 'APPROVED'}
                          onClick={() => moderate(p.id, 'APPROVED')}
                        >
                          <Check className="mr-1 h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busyId === p.id || p.approvalStatus === 'REJECTED'}
                          onClick={() => moderate(p.id, 'REJECTED')}
                        >
                          <X className="mr-1 h-3.5 w-3.5" /> Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
