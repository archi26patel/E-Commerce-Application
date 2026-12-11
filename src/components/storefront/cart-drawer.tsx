'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCart } from '@/hooks/use-cart';
import { useUiStore } from '@/stores/ui-store';
import { formatINR } from '@/utils/format';

export function CartDrawer() {
  const open = useUiStore((s) => s.cartDrawerOpen);
  const setOpen = useUiStore((s) => s.setCartDrawerOpen);
  const { cart, updateQuantity, applyCoupon, isMutating } = useCart();
  const [couponInput, setCouponInput] = useState('');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label="Shopping cart drawer"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-card shadow-2xl"
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-bold">Your Basket ({cart?.itemCount ?? 0})</h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close cart drawer"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {!cart || cart.itemCount === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="h-12 w-12 text-muted-foreground/60" />
              <p className="mt-4 font-display text-base font-bold">Your basket is empty</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add fresh produce, dairy, or pantry staples from a nearby dark store.
              </p>
              <Button asChild className="mt-5" onClick={() => setOpen(false)}>
                <Link href="/products">Start Shopping</Link>
              </Button>
            </div>
          ) : (
            <>
              {cart.pricing.amountToFreeDelivery > 0 ? (
                <div className="rounded-xl bg-accent px-3.5 py-2.5 text-xs font-medium text-accent-foreground">
                  Add <strong>{formatINR(cart.pricing.amountToFreeDelivery)}</strong> more for FREE
                  delivery!
                </div>
              ) : (
                <div className="rounded-xl bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Unlocked FREE express delivery!
                </div>
              )}

              {cart.groups.map((group) => (
                <div
                  key={group.warehouseId}
                  className="space-y-2.5 rounded-xl border border-border p-3.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">{group.warehouseName}</span>
                    <span className="text-muted-foreground">{group.warehouseCity}</span>
                  </div>
                  <div className="divide-y divide-border">
                    {group.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 py-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="h-14 w-14 rounded-lg border border-border object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/products/${item.productSlug}`}
                            onClick={() => setOpen(false)}
                            className="line-clamp-1 text-sm font-semibold hover:text-primary"
                          >
                            {item.productName}
                          </Link>
                          <p className="text-xs text-muted-foreground">{item.variantTitle}</p>
                          <p className="mt-1 text-sm font-bold tabular-nums">
                            {formatINR(item.lineTotal)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 rounded-lg border border-primary/30 bg-accent px-1.5 py-1">
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() =>
                              void updateQuantity({ itemId: item.id, quantity: item.quantity - 1 })
                            }
                            aria-label="Decrease quantity"
                            className="p-0.5 text-primary hover:opacity-80"
                          >
                            {item.quantity === 1 ? (
                              <Trash2 className="h-3.5 w-3.5" />
                            ) : (
                              <Minus className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <span className="min-w-[20px] text-center text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() =>
                              void updateQuantity({ itemId: item.id, quantity: item.quantity + 1 })
                            }
                            aria-label="Increase quantity"
                            className="p-0.5 text-primary hover:opacity-80"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="space-y-2 rounded-xl border border-border p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Tag className="h-3.5 w-3.5 text-primary" />
                  Apply Coupon (Try QUICK50)
                </div>
                <div className="flex gap-2">
                  <Input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="h-9 text-xs uppercase"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isMutating || !couponInput}
                    onClick={() => void applyCoupon(couponInput)}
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
              </div>
            </>
          )}
        </div>

        {cart && cart.itemCount > 0 && (
          <div className="border-t border-border bg-card p-5">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Item Subtotal</span>
                <span className="tabular-nums">{formatINR(cart.pricing.subtotal)}</span>
              </div>
              {cart.pricing.couponDiscount > 0 && (
                <div className="flex justify-between font-medium text-primary">
                  <span>Coupon Discount</span>
                  <span className="tabular-nums">-{formatINR(cart.pricing.couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Delivery + Handling</span>
                <span className="tabular-nums">
                  {formatINR(cart.pricing.deliveryFee + cart.pricing.handlingFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
                <span>To Pay</span>
                <span className="tabular-nums">{formatINR(cart.pricing.totalPayable)}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button asChild variant="outline" onClick={() => setOpen(false)}>
                <Link href="/cart">View Full Cart</Link>
              </Button>
              <Button asChild onClick={() => setOpen(false)}>
                <Link href="/checkout">Checkout</Link>
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
