'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { LocateFixed, MapPin, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUiStore } from '@/stores/ui-store';
import { toast } from '@/components/shared/toast';

const QUICK_AREAS = [
  { pincode: '400050', label: 'Bandra West, Mumbai' },
  { pincode: '560038', label: 'Indiranagar, Bengaluru' },
  { pincode: '110017', label: 'Saket, New Delhi' },
];

export function LocationSelectorModal() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const open = useUiStore((s) => s.locationModalOpen);
  const setOpen = useUiStore((s) => s.setLocationModalOpen);
  const selectedLocation = useUiStore((s) => s.selectedLocation);
  const setSelectedLocation = useUiStore((s) => s.setSelectedLocation);

  const [pincode, setPincode] = useState(selectedLocation?.pincode ?? '400050');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function applyLocation(payload: {
    pincode?: string;
    latitude?: number;
    longitude?: number;
    label?: string;
  }) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/location/check-serviceability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? 'Could not verify serviceability');
        return;
      }

      if (!json.data.serviceable || !json.data.location) {
        setError(
          'Sorry, no QUICKORA dark store currently serves that PIN code. Try 400050, 560038, or 110017.'
        );
        return;
      }

      setSelectedLocation(json.data.location);
      await queryClient.invalidateQueries();
      toast.success(
        `Delivering to ${json.data.location.label}`,
        `Estimated arrival in ${json.data.location.etaMinutes ?? 15} mins`
      );
      setOpen(false);
      router.refresh();
    } catch {
      setError('Network error checking delivery serviceability.');
    } finally {
      setLoading(false);
    }
  }

  function handleDetectGps() {
    if (!navigator.geolocation) {
      setError('Browser geolocation is unavailable. Please enter your 6-digit PIN code.');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void applyLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          label: 'Current GPS Location',
        });
      },
      () => {
        setLoading(false);
        setError('Location permission denied. Enter a 6-digit PIN code below.');
      },
      { timeout: 8000 }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            Select Delivery Location
          </DialogTitle>
          <DialogDescription>
            Product availability and dark-store delivery ETAs update dynamically for your area.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="loc-pincode">Enter 6-digit PIN Code</Label>
            <div className="flex gap-2">
              <Input
                id="loc-pincode"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="e.g. 400050"
                maxLength={6}
              />
              <Button
                type="button"
                onClick={() => void applyLocation({ pincode })}
                isLoading={loading}
              >
                Check
              </Button>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleDetectGps}
            disabled={loading}
          >
            <LocateFixed className="h-4 w-4 text-primary" />
            Use Current GPS Location
          </Button>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Active Dark Store Zones
            </p>
            <div className="grid gap-2">
              {QUICK_AREAS.map((area) => {
                const isSelected = selectedLocation?.pincode === area.pincode;
                return (
                  <button
                    key={area.pincode}
                    type="button"
                    onClick={() => void applyLocation(area)}
                    disabled={loading}
                    className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5 text-left text-sm transition-colors hover:border-primary/60 hover:bg-muted/50"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{area.label}</p>
                      <p className="text-xs text-muted-foreground">PIN {area.pincode}</p>
                    </div>
                    {isSelected && <CheckCircle2 className="h-4 w-4 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
