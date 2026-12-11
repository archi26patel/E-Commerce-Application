'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Heart, Minus, Plus, ShieldCheck, Star, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCart } from '@/hooks/use-cart';
import { formatIndianDateTime, formatINR } from '@/utils/format';
import { toast } from '@/components/shared/toast';
import { cn } from '@/lib/utils';

export interface ProductDetailDTO {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  hsnCode: string;
  gstRate: number;
  isPerishable: boolean;
  isVeg: boolean | null;
  ratingAvg: number;
  reviewCount: number;
  etaMinutes: number | null;
  category: { id: string; name: string; slug: string };
  brand: { id: string; name: string; slug: string } | null;
  seller: { id: string; storeName: string };
  images: Array<{ id: string; url: string; altText: string }>;
  attributes: Array<{ key: string; value: string }>;
  variants: Array<{
    id: string;
    sku: string;
    title: string;
    mrp: number;
    sellingPrice: number;
    discountPercent: number;
    maxOrderQty: number;
    availableQuantity: number;
    warehouseId: string | null;
    inStock: boolean;
  }>;
  reviews: Array<{
    id: string;
    rating: number;
    title: string | null;
    comment: string | null;
    isVerifiedPurchase: boolean;
    authorName: string;
    createdAt: string;
  }>;
}

export function ProductDetailView({ product }: { product: ProductDetailDTO }) {
  const router = useRouter();
  const { findItemByVariant, addItem, updateQuantity, isMutating } = useCart();

  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0]?.id ?? '');
  const [selectedImage, setSelectedImage] = useState(
    product.images[0]?.url ?? '/images/catalog/vegetables.svg'
  );
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const variant = product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const cartItem = variant ? findItemByVariant(variant.id) : undefined;

  async function handleToggleWishlist() {
    if (!variant) return;
    const res = await fetch('/api/wishlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variantId: variant.id }),
    });
    if (res.status === 401) {
      toast.info('Sign in to save to wishlist');
      return;
    }
    const json = await res.json();
    if (res.ok && json.success) {
      toast.success(json.data.wishlisted ? 'Added to wishlist' : 'Removed from wishlist');
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/products/${product.slug}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, title: reviewTitle, comment: reviewComment }),
      });
      if (res.status === 401) {
        toast.info('Please sign in to submit a review');
        router.push('/auth/login');
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? 'Failed to submit review');
        return;
      }
      toast.success('Thank you! Your review has been published.');
      setReviewTitle('');
      setReviewComment('');
      router.refresh();
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left Gallery */}
        <div className="space-y-3">
          <div className="overflow-hidden rounded-3xl border border-border bg-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selectedImage}
              alt={product.name}
              className="h-80 w-full object-cover sm:h-96"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img.url)}
                  className={cn(
                    'overflow-hidden rounded-xl border p-1',
                    selectedImage === img.url ? 'border-primary' : 'border-border'
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.altText}
                    className="h-16 w-16 rounded-lg object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Purchase Info */}
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {product.brand && <Badge variant="outline">{product.brand.name}</Badge>}
              <Badge variant="info">{product.category.name}</Badge>
              <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                <Star className="h-3.5 w-3.5 fill-current" />
                {product.ratingAvg.toFixed(1)} ({product.reviewCount})
              </span>
            </div>

            <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {product.name}
            </h1>
            {product.shortDescription && (
              <p className="mt-2 text-sm text-muted-foreground">{product.shortDescription}</p>
            )}
          </div>

          {/* Pack Variants */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Select Pack Size / Unit
            </p>
            <div className="flex flex-wrap gap-2.5">
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantId(v.id)}
                  className={cn(
                    'rounded-xl border px-4 py-2.5 text-left text-xs transition-all',
                    v.id === variant?.id
                      ? 'border-primary bg-accent text-accent-foreground ring-1 ring-primary'
                      : 'border-border bg-card hover:border-primary/40'
                  )}
                >
                  <p className="font-bold">{v.title}</p>
                  <p className="mt-0.5 tabular-nums font-semibold">
                    {formatINR(v.sellingPrice, false)}{' '}
                    {v.mrp > v.sellingPrice && (
                      <span className="text-muted-foreground line-through">
                        {formatINR(v.mrp, false)}
                      </span>
                    )}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {variant && (
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-3xl font-extrabold tabular-nums">
                      {formatINR(variant.sellingPrice, false)}
                    </span>
                    {variant.mrp > variant.sellingPrice && (
                      <span className="text-base tabular-nums text-muted-foreground line-through">
                        MRP {formatINR(variant.mrp, false)}
                      </span>
                    )}
                    {variant.discountPercent > 0 && (
                      <Badge variant="secondary">{variant.discountPercent}% OFF</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Inclusive of all taxes (GST {product.gstRate}% • HSN {product.hsnCode})
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => void handleToggleWishlist()}
                  aria-label="Save to wishlist"
                >
                  <Heart className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                  <Clock className="h-4 w-4" />
                  {variant.inStock
                    ? `Express ${product.etaMinutes ?? 15} mins • ${variant.availableQuantity} in stock`
                    : 'Currently unavailable at your selected location'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Store className="h-4 w-4" />
                  Sold by <strong>{product.seller.storeName}</strong>
                </span>
              </div>

              {!variant.inStock || !variant.warehouseId ? (
                <Button disabled className="w-full">
                  Unavailable in Selected Area
                </Button>
              ) : cartItem ? (
                <div className="flex items-center justify-between rounded-xl bg-primary px-4 py-2.5 text-primary-foreground">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() =>
                      void updateQuantity({ itemId: cartItem.id, quantity: cartItem.quantity - 1 })
                    }
                    className="p-1"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-bold tabular-nums">
                    {cartItem.quantity} in Basket
                  </span>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() =>
                      void updateQuantity({ itemId: cartItem.id, quantity: cartItem.quantity + 1 })
                    }
                    className="p-1"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <Button
                  size="lg"
                  className="w-full"
                  disabled={isMutating}
                  onClick={() =>
                    void addItem({
                      variantId: variant.id,
                      warehouseId: variant.warehouseId!,
                      quantity: 1,
                    })
                  }
                >
                  Add to Basket • {formatINR(variant.sellingPrice, false)}
                </Button>
              )}
            </div>
          )}

          {product.description && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-display text-base font-bold">Product Highlights</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Ratings & Verified Reviews */}
      <section className="grid gap-8 border-t border-border pt-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold">
            Customer Reviews ({product.reviews.length})
          </h2>
          {product.reviews.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              No reviews yet. Be the first to review this product!
            </p>
          ) : (
            <div className="space-y-3">
              {product.reviews.map((rev) => (
                <div key={rev.id} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="success">{rev.rating} ★</Badge>
                      <span className="text-sm font-semibold">{rev.authorName}</span>
                      {rev.isVerifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                          <ShieldCheck className="h-3.5 w-3.5" /> Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatIndianDateTime(rev.createdAt)}
                    </span>
                  </div>
                  {rev.title && <p className="mt-2 text-sm font-semibold">{rev.title}</p>}
                  {rev.comment && (
                    <p className="mt-1 text-sm text-muted-foreground">{rev.comment}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => void handleReviewSubmit(e)}
          className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5"
        >
          <h3 className="font-display text-base font-bold">Write a Review</h3>
          <div className="space-y-1.5">
            <Label htmlFor="rev-rating">Rating</Label>
            <select
              id="rev-rating"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value={5}>5 ★ — Excellent</option>
              <option value={4}>4 ★ — Very Good</option>
              <option value={3}>3 ★ — Average</option>
              <option value={2}>2 ★ — Fair</option>
              <option value={1}>1 ★ — Poor</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rev-title">Headline</Label>
            <Input
              id="rev-title"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="Super fresh quality!"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rev-comment">Review</Label>
            <Textarea
              id="rev-comment"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share freshness, packaging, and delivery experience..."
              required
            />
          </div>
          <Button type="submit" className="w-full" isLoading={submittingReview}>
            Submit Review
          </Button>
        </form>
      </section>
    </div>
  );
}
