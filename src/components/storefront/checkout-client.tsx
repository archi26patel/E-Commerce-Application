'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, CreditCard, MapPin, ShieldCheck, Truck, Wallet } from 'lucide-react';
import type { CheckoutPreviewResult } from '@/modules/orders/checkout.service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api-client';
import { formatINR } from '@/utils/format';
import { toast } from '@/components/shared/toast';

export interface CustomerAddressItem {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export function CheckoutClient({
  addresses,
  initialCartCount,
}: {
  addresses: CustomerAddressItem[];
  initialCartCount: number;
}) {
  const router = useRouter();
  const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [selectedAddressId, setSelectedAddressId] = useState(defaultAddr?.id ?? '');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'RAZORPAY'>('COD');
  const [notes, setNotes] = useState('');
  const [preview, setPreview] = useState<CheckoutPreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [reloadSeq, setReloadSeq] = useState(0);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? `chk-${crypto.randomUUID()}`
      : `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  useEffect(() => {
    if (!selectedAddressId || initialCartCount === 0) return;
    let active = true;
    setLoadingPreview(true);
    setPreviewError(null);
    apiRequest<{ preview: CheckoutPreviewResult }>('/api/checkout/preview', {
      method: 'POST',
      body: JSON.stringify({ addressId: selectedAddressId }),
    })
      .then((res) => {
        if (!active) return;
        setPreview(res.preview);
        if (!res.preview.pricing.codEligible) {
          setPaymentMethod((prev) => (prev === 'COD' ? 'RAZORPAY' : prev));
        }
      })
      .catch((err) => {
        if (!active) return;
        setPreview(null);
        setPreviewError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [selectedAddressId, initialCartCount, reloadSeq]);

  async function handleCleanUnserviceable() {
    if (!selectedAddressId) return;
    setCleaning(true);
    try {
      const res = await apiRequest<{ removedCount: number; cart: { itemCount: number } }>(
        '/api/cart/cleanup-unserviceable',
        {
          method: 'POST',
          body: JSON.stringify({ addressId: selectedAddressId }),
        }
      );
      if (res.removedCount > 0) {
        toast.success(`Removed ${res.removedCount} out-of-area item(s) from cart`);
      }
      if (res.cart.itemCount === 0) {
        router.push('/products');
      } else {
        setReloadSeq((n) => n + 1);
      }
      router.refresh();
    } catch (err) {
      toast.error('Failed to clean cart', (err as Error).message);
    } finally {
      setCleaning(false);
    }
  }

  async function handlePlaceOrder() {
    if (!selectedAddressId || !preview) return;
    setPlacing(true);
    try {
      const res = await apiRequest<{ order: { id: string; orderNumber: string; totalAmount: number } }>(
        '/api/checkout',
        {
          method: 'POST',
          body: JSON.stringify({
            addressId: selectedAddressId,
            paymentMethod,
            idempotencyKey,
            notes: notes.trim() || undefined,
          }),
        }
      );

      if (paymentMethod === 'COD') {
        toast.success(`Order ${res.order.orderNumber} placed!`);
        router.push(`/account/orders/${res.order.id}/tracking`);
      } else {
        toast.info('Order created! Proceed to payment confirmation.');
        router.push(`/account/orders/${res.order.id}`);
      }
      router.refresh();
    } catch (err) {
      toast.error('Order could not be placed', (err as Error).message);
    } finally {
      setPlacing(false);
    }
  }

  if (initialCartCount === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Your Cart is Empty</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Add groceries or essentials from a nearby dark store to begin checkout.
          </p>
          <Button asChild>
            <Link href="/products">Browse Products</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4 text-primary" /> 1. Select Delivery Address
            </CardTitle>
            <Button asChild size="sm" variant="outline">
              <Link href="/account/addresses">+ Manage Addresses</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {addresses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No saved addresses yet. Add a delivery address first.
              </p>
            ) : (
              addresses.map((addr) => {
                const selected = addr.id === selectedAddressId;
                return (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => setSelectedAddressId(addr.id)}
                    className={`w-full rounded-xl border p-3.5 text-left text-sm transition-colors ${
                      selected
                        ? 'border-primary bg-accent/50'
                        : 'border-border hover:bg-muted/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold">
                        {addr.label} · {addr.recipientName}
                      </span>
                      <span className="font-mono text-xs">{addr.pincode}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {addr.line1}, {addr.city}, {addr.state} · {addr.phone}
                    </p>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        {previewError && (
          <div className="space-y-3 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            <p className="font-medium">{previewError}</p>
            <div className="flex flex-wrap gap-2">
              {previewError.toLowerCase().includes('delivery radius') && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  isLoading={cleaning}
                  onClick={handleCleanUnserviceable}
                >
                  Remove Out-of-Area Item(s) &amp; Retry
                </Button>
              )}
              <Button asChild size="sm" variant="outline">
                <Link href="/cart">Edit Cart</Link>
              </Button>
            </div>
          </div>
        )}

        {preview && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Truck className="h-4 w-4 text-primary" /> 2. Fulfillment Splits ({preview.splits.length}{' '}
                {preview.splits.length === 1 ? 'Consignment' : 'Consignments'})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {preview.splits.map((group) => (
                <div key={group.splitKey} className="rounded-xl border border-border p-3.5 text-sm">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                    <div>
                      <p className="font-bold">
                        {group.warehouseName} ({group.warehouseCode})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Seller: {group.sellerName} · ~{group.etaMinutes} mins ({group.distanceKm} km)
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatINR(group.groupTotal)}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {group.lines.map((line) => (
                      <li key={line.cartItemId} className="flex justify-between">
                        <span>
                          {line.productName} ({line.variantTitle}) × {line.quantity}
                        </span>
                        <span className="font-medium tabular-nums">
                          {formatINR(line.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-4 w-4 text-primary" /> 3. Payment Method
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={preview ? !preview.pricing.codEligible : false}
                onClick={() => setPaymentMethod('COD')}
                className={`rounded-xl border p-3.5 text-left text-sm ${
                  paymentMethod === 'COD'
                    ? 'border-primary bg-accent/50'
                    : 'border-border hover:bg-muted/50'
                }`}
              >
                <p className="flex items-center gap-2 font-bold">
                  <Wallet className="h-4 w-4 text-primary" /> Cash / UPI on Delivery
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {preview && !preview.pricing.codEligible
                    ? `Unavailable above ₹${preview.pricing.codMaxOrderAmount}`
                    : 'Pay rider cleanly upon OTP verification'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('RAZORPAY')}
                className={`rounded-xl border p-3.5 text-left text-sm ${
                  paymentMethod === 'RAZORPAY'
                    ? 'border-primary bg-accent/50'
                    : 'border-border hover:bg-muted/50'
                }`}
              >
                <p className="flex items-center gap-2 font-bold">
                  <CreditCard className="h-4 w-4 text-primary" /> Razorpay Online (UPI/Cards)
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Instant HMAC-verified gateway payment
                </p>
              </button>
            </div>

            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Delivery instructions (e.g. Ring doorbell once, leave at gate)..."
            />
          </CardContent>
        </Card>
      </div>

      <div>
        <Card className="sticky top-20">
          <CardHeader>
            <CardTitle className="text-base">Order Bill Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {loadingPreview && (
              <p className="text-xs text-muted-foreground">Computing GST & live stock...</p>
            )}
            {preview ? (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Item Total (MRP {formatINR(preview.pricing.mrpTotal, false)})</span>
                  <span className="tabular-nums">{formatINR(preview.pricing.subtotal)}</span>
                </div>
                {preview.pricing.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Coupon ({preview.coupon?.code})</span>
                    <span className="tabular-nums">
                      -{formatINR(preview.pricing.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery Fee</span>
                  <span className="tabular-nums">
                    {preview.pricing.deliveryFee === 0
                      ? 'FREE'
                      : formatINR(preview.pricing.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Handling Fee</span>
                  <span className="tabular-nums">{formatINR(preview.pricing.handlingFee)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Included GST (HSN Breakdown)</span>
                  <span className="tabular-nums">{formatINR(preview.pricing.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-3 text-base font-extrabold">
                  <span>To Pay</span>
                  <span className="tabular-nums">{formatINR(preview.pricing.totalPayable)}</span>
                </div>
                <Button
                  className="w-full"
                  size="lg"
                  isLoading={placing}
                  disabled={!!previewError || loadingPreview}
                  onClick={handlePlaceOrder}
                >
                  <CheckCircle2 className="mr-1.5 h-4 w-4" /> Place Order ({paymentMethod})
                </Button>
                <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Idempotent stock reservation lock
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Select a serviceable delivery address to view bill details.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
