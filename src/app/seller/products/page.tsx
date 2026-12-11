'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Package, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatINR } from '@/utils/format';

interface SellerProductRow {
  id: string;
  name: string;
  categoryName: string;
  brandName: string | null;
  hsnCode: string;
  gstRate: number;
  approvalStatus: string;
  imageUrl: string;
  variants: Array<{
    id: string;
    sku: string;
    title: string;
    mrp: number;
    sellingPrice: number;
    totalAvailable: number;
  }>;
}

export default function SellerProductsPage() {
  const { data, isLoading } = useQuery<SellerProductRow[]>({
    queryKey: ['seller', 'products'],
    queryFn: async () => {
      const res = await fetch('/api/sellers/me/products');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error('Failed to load products');
      return json.data.products;
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Seller Catalog</h1>
          <p className="text-sm text-muted-foreground">
            Manage SKUs, pricing, HSN/GST slabs, and admin approval status.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/seller/pricing">Bulk Pricing</Link>
          </Button>
          <Button asChild>
            <Link href="/seller/products/new">
              <Plus className="h-4 w-4" /> Add Product
            </Link>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products listed yet"
          description="Submit your first SKU with GST and HSN details for marketplace approval."
          action={
            <Button asChild>
              <Link href="/seller/products/new">Create First Product</Link>
            </Button>
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>SKU / Pack</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price / MRP</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Approval</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((p) => {
              const v = p.variants[0];
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-semibold">{p.name}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {v?.sku} ({v?.title})
                  </TableCell>
                  <TableCell>{p.categoryName}</TableCell>
                  <TableCell className="tabular-nums">
                    {v ? `${formatINR(v.sellingPrice, false)} / ${formatINR(v.mrp, false)}` : '-'}
                  </TableCell>
                  <TableCell className="tabular-nums">{v?.totalAvailable ?? 0}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.approvalStatus} />
                  </TableCell>
                  <TableCell className="space-x-2">
                    <Link
                      href={`/seller/products/${p.id}/edit`}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Edit
                    </Link>
                    <Link
                      href={`/seller/products/${p.id}/images`}
                      className="text-xs font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Images
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
