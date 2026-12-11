'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Award, Check, IndianRupee, MapPin, Navigation, Power, Star, X } from 'lucide-react';
import { KpiCard } from '@/components/shared/kpi-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatINR } from '@/utils/format';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export interface DeliveryDashboardData {
  partner: {
    id: string;
    partnerCode: string;
    fullName: string;
    phone: string;
    vehicleType: string;
    vehicleNumber: string | null;
    kycStatus: string;
    isOnline: boolean;
    isAvailable: boolean;
    ratingAvg: number;
    completedDeliveries: number;
    totalEarnings: number;
    currentLat: number | null;
    currentLng: number | null;
    assignedWarehouse: { name: string; code: string; city: string } | null;
  };
  activeAssignments: Array<{
    id: string;
    status: string;
    pickupDistanceKm: number;
    deliveryDistanceKm: number;
    payoutAmount: number;
    childOrderNumber: string;
    paymentMethod: string;
    collectCashAmount: number;
    warehouse: { name: string; code: string; address: string; city: string };
    customerAddress: { recipientName: string; line1: string; city: string; pincode: string } | null;
    itemCount: number;
  }>;
  incentives: Array<{
    id: string;
    title: string;
    milestoneTarget: number;
    achievedCount: number;
    bonusAmount: number;
    isUnlocked: boolean;
  }>;
}

export function DeliveryDashboardClient({
  initialData,
}: {
  initialData: DeliveryDashboardData;
}) {
  const [data, setData] = useState(initialData);
  const [busy, setBusy] = useState(false);

  async function toggleOnline() {
    const nextOnline = !data.partner.isOnline;
    setBusy(true);
    try {
      await apiRequest('/api/delivery/me/availability', {
        method: 'PATCH',
        body: JSON.stringify({
          isOnline: nextOnline,
          latitude: data.partner.currentLat ?? 19.0601,
          longitude: data.partner.currentLng ?? 72.8300,
        }),
      });
      setData((prev) => ({
        ...prev,
        partner: { ...prev.partner, isOnline: nextOnline },
      }));
      toast.success(nextOnline ? 'You are now ONLINE for orders' : 'You are now OFFLINE');
    } catch (err) {
      toast.error('Availability change blocked', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function pingGps() {
    setBusy(true);
    try {
      const lat = data.partner.currentLat ?? 19.0601;
      const lng = data.partner.currentLng ?? 72.8300;
      await apiRequest('/api/delivery/me/location', {
        method: 'POST',
        body: JSON.stringify({
          latitude: lat,
          longitude: lng,
          assignmentId: data.activeAssignments[0]?.id,
        }),
      });
      toast.success(`GPS breadcrumb synced (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    } catch (err) {
      toast.error('GPS sync failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function decideAssignment(id: string, decision: 'ACCEPT' | 'REJECT') {
    setBusy(true);
    try {
      await apiRequest(`/api/delivery/assignments/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reason: decision === 'REJECT' ? 'Partner declined from dashboard' : undefined,
        }),
      });
      const fresh = await apiRequest<DeliveryDashboardData>('/api/delivery/me');
      setData(fresh);
      toast.success(decision === 'ACCEPT' ? 'Assignment accepted!' : 'Assignment declined');
    } catch (err) {
      toast.error('Action failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{data.partner.fullName}</h1>
          <p className="font-mono text-xs text-muted-foreground">
            {data.partner.partnerCode} · {data.partner.vehicleType} ({data.partner.vehicleNumber ?? '—'})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={data.partner.kycStatus} />
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={pingGps}
          >
            <MapPin className="mr-1.5 h-4 w-4" /> Sync GPS
          </Button>
          <Button
            size="sm"
            variant={data.partner.isOnline ? 'destructive' : 'default'}
            isLoading={busy}
            onClick={toggleOnline}
          >
            <Power className="mr-1.5 h-4 w-4" />
            {data.partner.isOnline ? 'Go Offline' : 'Go Online'}
          </Button>
        </div>
      </div>

      {data.partner.kycStatus !== 'APPROVED' && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300">
          Your KYC verification is <strong>{data.partner.kycStatus}</strong>.{' '}
          <Link href="/delivery/kyc" className="font-bold underline">
            Complete KYC upload
          </Link>{' '}
          so an admin can approve your account for live deliveries.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Shift Status"
          value={data.partner.isOnline ? 'ONLINE' : 'OFFLINE'}
          subtitle={data.partner.assignedWarehouse?.code ?? 'Roaming fleet'}
          icon={Navigation}
        />
        <KpiCard
          title="Total Earnings"
          value={formatINR(data.partner.totalEarnings, false)}
          subtitle={`${data.partner.completedDeliveries} trips completed`}
          icon={IndianRupee}
        />
        <KpiCard
          title="Customer Rating"
          value={`${data.partner.ratingAvg.toFixed(1)} ★`}
          subtitle="High SLA partner score"
          icon={Star}
        />
        <KpiCard
          title="Active Milestones"
          value={data.incentives.length}
          subtitle="Weekly bonus streaks"
          icon={Award}
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Active Delivery Tasks</CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link href="/delivery/assignments">View All</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.activeAssignments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {data.partner.isOnline
                ? 'Listening for nearby ready-for-pickup consignments...'
                : 'Switch Online above to start receiving hyperlocal delivery offers.'}
            </p>
          ) : (
            data.activeAssignments.map((a) => (
              <div
                key={a.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-primary">{a.childOrderNumber}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="font-medium">
                    Pickup: {a.warehouse.name} ({a.pickupDistanceKm} km) → Drop:{' '}
                    {a.customerAddress?.line1 ?? a.warehouse.city} ({a.deliveryDistanceKm} km)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Est. Payout: <strong>{formatINR(a.payoutAmount)}</strong> · {a.itemCount} items ·{' '}
                    {a.paymentMethod === 'COD'
                      ? `Collect Cash ${formatINR(a.collectCashAmount)}`
                      : 'Prepaid'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {a.status === 'OFFERED' ? (
                    <>
                      <Button disabled={busy} onClick={() => decideAssignment(a.id, 'ACCEPT')}>
                        <Check className="mr-1 h-4 w-4" /> Accept
                      </Button>
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() => decideAssignment(a.id, 'REJECT')}
                      >
                        <X className="mr-1 h-4 w-4" /> Reject
                      </Button>
                    </>
                  ) : (
                    <Button asChild>
                      <Link href={`/delivery/assignments/${a.id}`}>Continue Trip →</Link>
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
