'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/shared/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useCart } from '@/hooks/use-cart';
import { formatINR } from '@/utils/format';

export default function CartPage() {
  const { cart, isLoading, updateQuantity, applyCoupon, isMutating } = useCart();
  const [couponCode, setCouponCode] = useState('');

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!cart || cart.itemCount === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <EmptyState
          icon={ShoppingBag}
          title="Your shopping basket is empty"
          description="Browse categories and add products from a dark store near your delivery location."
          action={
            <Button asChild>
              <Link href="/products">Browse Products</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        Shopping Cart ({cart.itemCount} item{cart.itemCount > 1 ? 's' : ''})
      </h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        <div className="space-y-4">
          {cart.groups.map((group) => (
            <Card key={group.warehouseId}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Fulfilled by {group.warehouseName} ({group.warehouseCity})
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {group.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-16 w-16 rounded-xl border border-border object-cover"
                      />
                      <div>
                        <Link
                          href={`/products/${item.productSlug}`}
                          className="font-semibold hover:text-primary"
                        >
                          {item.productName}
                        </Link>
                        <p className="text-xs text-muted-foreground">{item.variantTitle}</p>
                        <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                          {formatINR(item.unitPrice)} each
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2 rounded-xl border border-border px-2 py-1">
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            void updateQuantity({ itemId: item.id, quantity: item.quantity - 1 })
                          }
                          aria-label="Decrease quantity"
                        >
                          {item.quantity === 1 ? (
                            <Trash2 className="h-4 w-4 text-destructive" />
                          ) : (
                            <Minus className="h-4 w-4" />
                          )}
                        </button>
                        <span className="min-w-[24px] text-center text-sm font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            void updateQuantity({ itemId: item.id, quantity: item.quantity + 1 })
                          }
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <span className="min-w-[80px] text-right font-bold tabular-nums">
                        {formatINR(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Tag className="h-4 w-4 text-primary" />
                Apply Coupon
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter QUICK50 or FRESH20"
                />
                <Button
                  variant="outline"
                  disabled={isMutating || !couponCode}
                  onClick={() => void applyCoupon(couponCode)}
                >
                  Apply
                </Button>
              </div>
              {cart.couponCode && (
                <div className="flex items-center justify-between text-xs text-primary">
                  <span>{cart.couponMessage}</span>
                  <button
                    type="button"
                    onClick={() => void applyCoupon(null)}
                    className="font-semibold underline"
                  >
                    Remove
                  </button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bill Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Item Subtotal</span>
                <span className="tabular-nums">{formatINR(cart.pricing.subtotal)}</span>
              </div>
              {cart.pricing.mrpSavings > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>MRP Savings</span>
                  <span className="tabular-nums">-{formatINR(cart.pricing.mrpSavings)}</span>
                </div>
              )}
              {cart.pricing.couponDiscount > 0 && (
                <div className="flex justify-between text-primary">
                  <span>Coupon Savings</span>
                  <span className="tabular-nums">-{formatINR(cart.pricing.couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Delivery Fee</span>
                <span className="tabular-nums">
                  {cart.pricing.deliveryFee === 0 ? 'FREE' : formatINR(cart.pricing.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Handling Fee</span>
                <span className="tabular-nums">{formatINR(cart.pricing.handlingFee)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-lg font-extrabold">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatINR(cart.pricing.totalPayable)}</span>
              </div>
              <Button asChild size="lg" className="mt-4 w-full">
                <Link href="/checkout">Proceed to Checkout</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
