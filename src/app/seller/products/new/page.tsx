'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/shared/toast';

export default function NewSellerProductPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    brandId: '',
    shortDescription: '',
    description: '',
    hsnCode: '2106',
    gstRate: 5,
    imageUrl: '/images/catalog/vegetables.svg',
    sku: '',
    title: '500 g Pack',
    unitValue: 500,
    unitMeasure: 'g',
    mrp: 100,
    sellingPrice: 85,
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await fetch('/api/categories');
      const json = await res.json();
      return (json.data?.categories ?? []) as Array<{ id: string; name: string }>;
    },
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/sellers/me/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          categoryId: form.categoryId || categories?.[0]?.id,
          shortDescription: form.shortDescription,
          description: form.description,
          hsnCode: form.hsnCode,
          gstRate: Number(form.gstRate),
          imageUrl: form.imageUrl,
          variant: {
            sku: form.sku,
            title: form.title,
            unitValue: Number(form.unitValue),
            unitMeasure: form.unitMeasure,
            mrp: Number(form.mrp),
            sellingPrice: Number(form.sellingPrice),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? 'Could not create product');
        return;
      }
      toast.success('Product submitted for Super Admin approval');
      router.push('/seller/products');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Add New Product</CardTitle>
          <CardDescription>
            New seller SKUs enter PENDING APPROVAL until verified by Super Admin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Product Name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  value={form.categoryId || categories?.[0]?.id || ''}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {categories?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>SKU Code</Label>
                <Input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                  placeholder="FM-ORG-500"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Pack Title</Label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>HSN Code</Label>
                <Input
                  value={form.hsnCode}
                  onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>GST Rate (%)</Label>
                <Input
                  type="number"
                  value={form.gstRate}
                  onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>MRP (₹)</Label>
                <Input
                  type="number"
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Selling Price (₹)</Label>
                <Input
                  type="number"
                  value={form.sellingPrice}
                  onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>
            <Button type="submit" isLoading={loading}>
              Submit Product for Approval
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
