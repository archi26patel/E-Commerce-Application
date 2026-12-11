'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/shared/toast';

export default function EditSellerProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [mrp, setMrp] = useState(0);
  const [sellingPrice, setSellingPrice] = useState(0);
  const [variantId, setVariantId] = useState('');
  const [saving, setSaving] = useState(false);

  const { data } = useQuery({
    queryKey: ['seller', 'products'],
    queryFn: async () => {
      const res = await fetch('/api/sellers/me/products');
      const json = await res.json();
      return json.data?.products ?? [];
    },
  });

  const product = data?.find((p: { id: string }) => p.id === id);

  useEffect(() => {
    if (product) {
      setName(product.name);
      const v = product.variants[0];
      if (v) {
        setVariantId(v.id);
        setMrp(v.mrp);
        setSellingPrice(v.sellingPrice);
      }
    }
  }, [product]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/sellers/me/products/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          variantId,
          mrp: Number(mrp),
          sellingPrice: Number(sellingPrice),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? 'Update failed');
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['seller', 'products'] });
      toast.success('Product updated');
      router.push('/seller/products');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Edit Seller Product</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Product Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>MRP (₹)</Label>
                <Input
                  type="number"
                  value={mrp}
                  onChange={(e) => setMrp(Number(e.target.value))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Selling Price (₹)</Label>
                <Input
                  type="number"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(Number(e.target.value))}
                  required
                />
              </div>
            </div>
            <Button type="submit" isLoading={saving}>
              Save Updates
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
