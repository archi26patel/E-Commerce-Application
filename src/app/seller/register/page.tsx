'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/shared/toast';

export default function SellerRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: '',
    storeName: '',
    phone: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/sellers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? 'Could not register seller');
        return;
      }
      toast.success('Merchant account created! Complete your business & KYC onboarding.');
      router.push('/seller/onboarding');
      router.refresh();
    } catch {
      setError('Network error during seller registration.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3">
          <BrandLogo href="/" portalLabel="Seller Portal" />
          <div>
            <CardTitle className="text-2xl">Become a QUICKORA Seller</CardTitle>
            <CardDescription className="mt-1">
              List products across neighborhood dark stores and track settlements in real time.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
              {error}
            </div>
          )}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="s-name">Owner / Authorized Signatory Name</Label>
              <Input
                id="s-name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-store">Store / Trade Name</Label>
              <Input
                id="s-store"
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-phone">10-digit Business Mobile</Label>
              <Input
                id="s-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-email">Business Email</Label>
              <Input
                id="s-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-pass">Password</Label>
              <Input
                id="s-pass"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 8 chars, upper, lower & number"
                required
              />
            </div>
            <Button type="submit" className="w-full" isLoading={loading}>
              Register Seller Account
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Already onboarded?{' '}
            <Link href="/seller/login" className="font-semibold text-primary hover:underline">
              Seller Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
