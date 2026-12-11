'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, ExternalLink, MapPin, PackageCheck, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatIndianDateTime, formatINR } from '@/utils/format';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export interface AssignmentDetailData {
  id: string;
  status: string;
  otpAttempts: number;
  pickupDistanceKm: number;
  deliveryDistanceKm: number;
  payoutAmount: number;
  childOrderNumber: string;
  paymentMethod: string;
  collectCashAmount: number;
  warehouse: {
    name: string;
    code: string;
    address: string;
    city: string;
    lat: number;
    lng: number;
  };
  customerAddress: {
    recipientName: string;
    phone: string;
    line1: string;
    city: string;
    pincode: string;
    lat: number;
    lng: number;
  } | null;
  items: Array<{ id: string; sku: string; productName: string; variantTitle: string; quantity: number }>;
  statusHistory: Array<{ id: string; toStatus: string; notes: string | null; createdAt: string }>;
}

export function DeliveryAssignmentDetailClient({
  assignment: initial,
}: {
  assignment: AssignmentDetailData;
}) {
  const router = useRouter();
  const [assignment, setAssignment] = useState(initial);
  const [otp, setOtp] = useState('');
  const [codCollected, setCodCollected] = useState(initial.paymentMethod !== 'COD');
  const [busy, setBusy] = useState(false);

  async function decide(decision: 'ACCEPT' | 'REJECT') {
    setBusy(true);
    try {
      await apiRequest(`/api/delivery/assignments/${assignment.id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      const fresh = await apiRequest<{ assignment: AssignmentDetailData }>(
        `/api/delivery/assignments/${assignment.id}`
      );
      setAssignment(fresh.assignment);
      toast.success(decision === 'ACCEPT' ? 'Accepted assignment' : 'Declined assignment');
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function updateTransit(status: 'PICKED_UP' | 'OUT_FOR_DELIVERY') {
    setBusy(true);
    try {
      await apiRequest(`/api/delivery/assignments/${assignment.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          latitude: assignment.warehouse.lat,
          longitude: assignment.warehouse.lng,
        }),
      });
      const fresh = await apiRequest<{ assignment: AssignmentDetailData }>(
        `/api/delivery/assignments/${assignment.id}`
      );
      setAssignment(fresh.assignment);
      toast.success(`Trip updated: ${status}`);
      router.refresh();
    } catch (err) {
      toast.error('Status update failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(`/api/delivery/assignments/${assignment.id}/verify-otp`, {
        method: 'POST',
        body: JSON.stringify({
          otp,
          codCollected,
          latitude: assignment.customerAddress?.lat ?? assignment.warehouse.lat,
          longitude: assignment.customerAddress?.lng ?? assignment.warehouse.lng,
        }),
      });
      const fresh = await apiRequest<{ assignment: AssignmentDetailData }>(
        `/api/delivery/assignments/${assignment.id}`
      );
      setAssignment(fresh.assignment);
      toast.success(`Delivered! Earned ${formatINR(assignment.payoutAmount)}`);
      router.refresh();
    } catch (err) {
      toast.error('OTP Verification Failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const pickupMapUrl = `https://www.google.com/maps/search/?api=1&query=${assignment.warehouse.lat},${assignment.warehouse.lng}`;
  const dropMapUrl = assignment.customerAddress
    ? `https://www.google.com/maps/search/?api=1&query=${assignment.customerAddress.lat},${assignment.customerAddress.lng}`
    : pickupMapUrl;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{assignment.childOrderNumber}</h1>
          <p className="text-sm text-muted-foreground">
            Trip Payout: <strong>{formatINR(assignment.payoutAmount)}</strong> · Pickup{' '}
            {assignment.pickupDistanceKm} km · Drop {assignment.deliveryDistanceKm} km
          </p>
        </div>
        <StatusBadge status={assignment.status} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Pickup Dark Store</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="font-semibold">
              {assignment.warehouse.name} ({assignment.warehouse.code})
            </p>
            <p className="text-muted-foreground">
              {assignment.warehouse.address}, {assignment.warehouse.city}
            </p>
            <Button asChild size="sm" variant="outline">
              <a href={pickupMapUrl} target="_blank" rel="noreferrer">
                <MapPin className="mr-1.5 h-4 w-4" /> Open Pickup Maps{' '}
                <ExternalLink className="ml-1 h-3 w-3" />
              </a>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Customer Dropoff</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {assignment.customerAddress ? (
              <>
                <p className="font-semibold">
                  {assignment.customerAddress.recipientName} ({assignment.customerAddress.phone})
                </p>
                <p className="text-muted-foreground">
                  {assignment.customerAddress.line1}, {assignment.customerAddress.city} —{' '}
                  {assignment.customerAddress.pincode}
                </p>
                <Button asChild size="sm" variant="outline">
                  <a href={dropMapUrl} target="_blank" rel="noreferrer">
                    <MapPin className="mr-1.5 h-4 w-4" /> Navigate to Customer{' '}
                    <ExternalLink className="ml-1 h-3 w-3" />
                  </a>
                </Button>
              </>
            ) : (
              <p className="text-muted-foreground">Address details pending.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Trip Actions & OTP Handover</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {assignment.status === 'OFFERED' && (
            <div className="flex gap-3">
              <Button isLoading={busy} onClick={() => decide('ACCEPT')}>
                Accept Assignment
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => decide('REJECT')}>
                Decline
              </Button>
            </div>
          )}

          {assignment.status === 'ACCEPTED' && (
            <Button isLoading={busy} onClick={() => updateTransit('PICKED_UP')}>
              <PackageCheck className="mr-1.5 h-4 w-4" /> Confirm Order Pickup at Dark Store
            </Button>
          )}

          {assignment.status === 'PICKED_UP' && (
            <Button isLoading={busy} onClick={() => updateTransit('OUT_FOR_DELIVERY')}>
              Start Navigation — Out for Delivery
            </Button>
          )}

          {(assignment.status === 'OUT_FOR_DELIVERY' || assignment.status === 'PICKED_UP') && (
            <form onSubmit={verifyOtp} className="space-y-4 rounded-2xl border border-border p-4">
              {assignment.paymentMethod === 'COD' && (
                <div className="rounded-xl bg-amber-500/10 p-3 text-sm">
                  <p className="font-bold text-amber-800 dark:text-amber-300">
                    Cash on Delivery: Collect {formatINR(assignment.collectCashAmount)}
                  </p>
                  <label className="mt-2 flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={codCollected}
                      onChange={(e) => setCodCollected(e.target.checked)}
                    />
                    I confirm I collected exact cash from the customer
                  </label>
                </div>
              )}
              <div className="space-y-1 max-w-xs">
                <Label>4-Digit Customer Delivery OTP</Label>
                <Input
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  maxLength={4}
                  placeholder="Enter 4-digit PIN"
                  required
                />
              </div>
              <Button type="submit" isLoading={busy}>
                <ShieldCheck className="mr-1.5 h-4 w-4" /> Verify OTP & Complete Delivery
              </Button>
            </form>
          )}

          {assignment.status === 'DELIVERED' && (
            <div className="flex items-center justify-between rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
              <span className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5" /> Delivery Completed & Payout Credited (
                {formatINR(assignment.payoutAmount)})
              </span>
              <Button asChild size="sm" variant="outline">
                <Link href="/delivery/earnings">View Earnings</Link>
              </Button>
            </div>
          )}

          <div className="border-t border-border pt-4">
            <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              Timeline ({assignment.items.length} line items)
            </p>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              {assignment.statusHistory.map((h) => (
                <li key={h.id}>
                  <strong className="text-foreground">{h.toStatus}</strong> · {h.notes} ·{' '}
                  {formatIndianDateTime(h.createdAt)}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
