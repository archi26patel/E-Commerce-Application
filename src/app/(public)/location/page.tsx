'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { MapPin, Navigation, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUiStore } from '@/stores/ui-store';
import { toast } from '@/components/shared/toast';

const SERVICEABLE_ZONES = [
  { pincode: '400050', city: 'Mumbai', label: 'Bandra West, Mumbai' },
  { pincode: '560038', city: 'Bengaluru', label: 'Indiranagar, Bengaluru' },
  { pincode: '110017', city: 'New Delhi', label: 'Saket, New Delhi' },
];

export default function LocationPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const selectedLocation = useUiStore((s) => s.selectedLocation);
  const setSelectedLocation = useUiStore((s) => s.setSelectedLocation);

  const [pincode, setPincode] = useState(selectedLocation?.pincode ?? '400050');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function selectPincode(targetPin: string) {
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch('/api/location/check-serviceability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pincode: targetPin }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data.serviceable) {
        setMessage(
          'Sorry, no dark store covers that PIN code yet. Select one of the active zones below.'
        );
        return;
      }
      setSelectedLocation(json.data.location);
      await queryClient.invalidateQueries();
      toast.success(`Location set to ${json.data.location.label}`);
      router.push('/');
      router.refresh();
    } catch {
      setMessage('Could not check serviceability right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <MapPin className="h-6 w-6 text-primary" />
            Delivery Location &amp; Serviceability
          </CardTitle>
          <CardDescription>
            Choose your delivery PIN code to view real dark-store inventory and delivery ETAs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {message && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              {message}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="page-pincode">Check 6-digit Indian PIN Code</Label>
            <div className="flex gap-2">
              <Input
                id="page-pincode"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="400050"
                maxLength={6}
              />
              <Button onClick={() => void selectPincode(pincode)} isLoading={loading}>
                Verify &amp; Shop
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live QUICKORA Dark Store Coverage
            </h2>
            {SERVICEABLE_ZONES.map((zone) => (
              <button
                key={zone.pincode}
                type="button"
                onClick={() => void selectPincode(zone.pincode)}
                className="flex w-full items-center justify-between rounded-2xl border border-border bg-background p-4 text-left transition-colors hover:border-primary/60 hover:bg-muted/40"
              >
                <div className="flex items-center gap-3">
                  <Navigation className="h-5 w-5 text-primary" />
                  <div>
                    <p className="font-semibold text-foreground">{zone.label}</p>
                    <p className="text-xs text-muted-foreground">
                      PIN {zone.pincode} • {zone.city}
                    </p>
                  </div>
                </div>
                {selectedLocation?.pincode === zone.pincode && (
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                )}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
