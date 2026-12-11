'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export function DeliveryProfileClient({
  partnerCode,
  fullName,
  phone,
  vehicleType: initialVehicleType,
  vehicleNumber: initialVehicleNumber,
  upiId: initialUpiId,
}: {
  partnerCode: string;
  fullName: string;
  phone: string;
  vehicleType: string;
  vehicleNumber: string | null;
  upiId: string | null;
}) {
  const [vehicleType, setVehicleType] = useState(initialVehicleType);
  const [vehicleNumber, setVehicleNumber] = useState(initialVehicleNumber ?? '');
  const [upiId, setUpiId] = useState(initialUpiId ?? '');
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/delivery/me', {
        method: 'PATCH',
        body: JSON.stringify({ vehicleType, vehicleNumber, upiId }),
      });
      toast.success('Partner vehicle & payout profile saved');
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Partner Profile & Vehicle Settings</h1>
        <p className="font-mono text-xs text-muted-foreground">
          {fullName} · {partnerCode} · {phone}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Vehicle & Payout Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Vehicle Type</Label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="EV_SCOOTER">EV Scooter</option>
                <option value="TWO_WHEELER">Two Wheeler</option>
                <option value="BICYCLE">Bicycle</option>
                <option value="VAN">Cargo Van</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Vehicle Number</Label>
              <Input value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} required />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>UPI ID for Payouts</Label>
              <Input value={upiId} onChange={(e) => setUpiId(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" isLoading={saving}>
                <Save className="mr-1.5 h-4 w-4" /> Save Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
