'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Clock, Heart, Minus, Plus } from 'lucide-react';
import type { ProductCardDTO } from '@/modules/products/catalog.service';
import { Button } from '@/components/ui/button';
import { useCart } from '@/hooks/use-cart';
import { formatINR } from '@/utils/format';
import { toast } from '@/components/shared/toast';
import { cn } from '@/lib/utils';

interface ProductCardProps {
  product: ProductCardDTO;
  initialWishlisted?: boolean;
}

export function ProductCard({ product, initialWishlisted = false }: ProductCardProps) {
  const { findItemByVariant, addItem, updateQuantity, isMutating } = useCart();
  const [wishlisted, setWishlisted] = useState(initialWishlisted);

  const variant = product.defaultVariant;
  const cartItem = findItemByVariant(variant.id);

  async function handleToggleWishlist() {
    try {
      const res = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId: variant.id }),
      });
      if (res.status === 401) {
        toast.info('Sign in to save items to your wishlist');
        return;
      }
      const json = await res.json();
      if (res.ok && json.success) {
        setWishlisted(json.data.wishlisted);
        toast.success(json.data.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist');
      }
    } catch {
      toast.error('Could not update wishlist');
    }
  }

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-3 shadow-sm transition-all hover:border-primary/40 hover:shadow-md">
      <div>
        <div className="relative overflow-hidden rounded-xl bg-muted/40">
          <Link href={`/products/${product.slug}`} className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-36 w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
          </Link>

          {variant.discountPercent > 0 && (
            <span className="absolute left-2 top-2 rounded-lg bg-secondary px-2 py-0.5 text-[10px] font-bold text-secondary-foreground shadow-sm">
              {variant.discountPercent}% OFF
            </span>
          )}

          <button
            type="button"
            onClick={() => void handleToggleWishlist()}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-card/90 text-muted-foreground shadow-sm backdrop-blur hover:text-destructive"
          >
            <Heart className={cn('h-4 w-4', wishlisted && 'fill-destructive text-destructive')} />
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-medium text-primary">
            <Clock className="h-3 w-3" />
            {product.etaMinutes ? `${product.etaMinutes} mins` : 'Check area'}
          </span>
          {product.isVeg !== null && (
            <span
              title={product.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
              className={cn(
                'inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border',
                product.isVeg ? 'border-emerald-600' : 'border-red-600'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  product.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                )}
              />
            </span>
          )}
        </div>

        <Link href={`/products/${product.slug}`} className="mt-1 block">
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-foreground group-hover:text-primary">
            {product.name}
          </h3>
        </Link>
        <p className="mt-0.5 text-xs text-muted-foreground">{variant.title}</p>
      </div>

      <div className="mt-3 flex items-end justify-between gap-2 pt-2">
        <div>
          <p className="text-base font-extrabold tabular-nums text-foreground">
            {formatINR(variant.sellingPrice, false)}
          </p>
          {variant.mrp > variant.sellingPrice && (
            <p className="text-xs tabular-nums text-muted-foreground line-through">
              {formatINR(variant.mrp, false)}
            </p>
          )}
        </div>

        {!variant.inStock || !variant.warehouseId ? (
          <span className="rounded-lg bg-muted px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground">
            Out of Stock
          </span>
        ) : cartItem ? (
          <div className="flex h-9 items-center gap-1.5 rounded-xl bg-primary px-2 text-primary-foreground shadow-sm">
            <button
              type="button"
              disabled={isMutating}
              onClick={() =>
                void updateQuantity({ itemId: cartItem.id, quantity: cartItem.quantity - 1 })
              }
              aria-label={`Decrease quantity of ${product.name}`}
              className="p-0.5 hover:opacity-80"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[18px] text-center text-xs font-bold tabular-nums">
              {cartItem.quantity}
            </span>
            <button
              type="button"
              disabled={isMutating}
              onClick={() =>
                void updateQuantity({ itemId: cartItem.id, quantity: cartItem.quantity + 1 })
              }
              aria-label={`Increase quantity of ${product.name}`}
              className="p-0.5 hover:opacity-80"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isMutating}
            onClick={() =>
              void addItem({
                variantId: variant.id,
                warehouseId: variant.warehouseId!,
                quantity: 1,
              })
            }
            className="h-9 border-primary/40 px-4 font-bold text-primary hover:bg-primary hover:text-primary-foreground"
          >
            ADD
          </Button>
        )}
      </div>
    </article>
  );
}
