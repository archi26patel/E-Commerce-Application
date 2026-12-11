'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useCart } from '@/hooks/use-cart';
import { formatINR } from '@/utils/format';
import { toast } from '@/components/shared/toast';

interface WishlistItemDTO {
  id: string;
  variantId: string;
  productSlug: string;
  productName: string;
  variantTitle: string;
  imageUrl: string;
  mrp: number;
  sellingPrice: number;
  inStock: boolean;
  warehouseId: string | null;
}

export default function WishlistPage() {
  const queryClient = useQueryClient();
  const { addItem } = useCart();

  const { data, isLoading } = useQuery<WishlistItemDTO[]>({
    queryKey: ['wishlist'],
    queryFn: async () => {
      const res = await fetch('/api/wishlist');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error('Failed to load wishlist');
      return json.data.items;
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (variantId: string) => {
      await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      toast.info('Removed from wishlist');
    },
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">My Wishlist</h1>

      <div className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-64 rounded-2xl" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="Your wishlist is empty"
            description="Tap the heart icon on any product to save it here for quick reordering."
            action={
              <Button asChild>
                <Link href="/products">Explore Products</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.map((item) => (
              <Card key={item.id}>
                <CardContent className="p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    className="h-36 w-full rounded-xl object-cover"
                  />
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="mt-3 block line-clamp-1 font-semibold hover:text-primary"
                  >
                    {item.productName}
                  </Link>
                  <p className="text-xs text-muted-foreground">{item.variantTitle}</p>
                  <p className="mt-2 font-bold tabular-nums">
                    {formatINR(item.sellingPrice, false)}
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={!item.inStock || !item.warehouseId}
                      onClick={() =>
                        item.warehouseId &&
                        void addItem({
                          variantId: item.variantId,
                          warehouseId: item.warehouseId,
                          quantity: 1,
                        })
                      }
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      {item.inStock ? 'Add' : 'Out of Stock'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void removeMutation.mutateAsync(item.variantId)}
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
