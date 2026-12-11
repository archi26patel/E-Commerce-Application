'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bike } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BrandLogo } from '@/components/shared/brand-logo';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export function DeliveryRegisterClient() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    vehicleType: 'EV_SCOOTER',
    vehicleNumber: '',
    licenseNumber: '',
    upiId: '',
  });
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/delivery/register', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      toast.success('Partner account created! Complete KYC to start deliveries.');
      router.push('/delivery/kyc');
      router.refresh();
    } catch (err) {
      toast.error('Registration failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto">
            <BrandLogo href="/" portalLabel="Delivery Onboarding" />
          </div>
          <CardTitle className="font-display text-xl">Join QUICKORA Fleet</CardTitle>
          <CardDescription>
            Zero-commission hyperlocal earnings, milestone incentives & instant UPI payouts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label>Full Name</Label>
              <Input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Mobile Number</Label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Email (Optional)</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Password</Label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                minLength={8}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Vehicle Type</Label>
              <select
                value={form.vehicleType}
                onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="EV_SCOOTER">EV Scooter</option>
                <option value="TWO_WHEELER">Motorcycle / Scooter</option>
                <option value="BICYCLE">Electric / Bicycle</option>
                <option value="VAN">Cargo Van</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Vehicle Registration #</Label>
              <Input
                value={form.vehicleNumber}
                onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value.toUpperCase() })}
                placeholder="MH02EQ1234"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Driving License #</Label>
              <Input
                value={form.licenseNumber}
                onChange={(e) => setForm({ ...form, licenseNumber: e.target.value.toUpperCase() })}
                placeholder="MH0220210012345"
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Payout UPI ID</Label>
              <Input
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                placeholder="name@okicici"
              />
            </div>
            <div className="sm:col-span-2 pt-2">
              <Button type="submit" isLoading={saving} className="w-full">
                <Bike className="mr-1.5 h-4 w-4" /> Register as Delivery Partner
              </Button>
            </div>
          </form>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Already registered?{' '}
            <Link href="/delivery/login" className="font-semibold text-primary hover:underline">
              Sign in to Partner App
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
