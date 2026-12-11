'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusBadge } from '@/components/shared/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/shared/toast';

export function SellerProfileEditor({ isOnboarding = false }: { isOnboarding?: boolean }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    legalName: '',
    tradeName: '',
    businessType: 'PRIVATE_LIMITED',
    gstin: '',
    pan: '',
    fssaiNumber: '',
    pickupAddress: '',
    stateCode: '27',
    pincode: '400050',
    supportEmail: '',
    supportPhone: '',
    bankAccountHolderName: '',
    bankAccountNumber: '',
    ifscCode: '',
    bankName: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['seller', 'me'],
    queryFn: async () => {
      const res = await fetch('/api/sellers/me');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error('Failed to load seller profile');
      return json.data.profile;
    },
  });

  useEffect(() => {
    if (!data) return;
    setForm((prev) => ({
      ...prev,
      legalName: data.businessProfile?.legalName ?? data.storeName ?? '',
      tradeName: data.businessProfile?.tradeName ?? data.storeName ?? '',
      businessType: data.businessProfile?.businessType ?? 'PRIVATE_LIMITED',
      gstin: data.businessProfile?.gstin ?? data.gstin ?? '',
      fssaiNumber: data.businessProfile?.fssaiNumber ?? '',
      pickupAddress: data.businessProfile?.pickupAddress ?? '',
      stateCode: data.businessProfile?.stateCode ?? data.stateCode ?? '27',
      pincode: data.businessProfile?.pincode ?? '400050',
      supportEmail: data.businessProfile?.supportEmail ?? '',
      supportPhone: data.businessProfile?.supportPhone ?? '',
      bankAccountHolderName: data.bankAccount?.accountHolderName ?? '',
      ifscCode: data.bankAccount?.ifscCode ?? '',
      bankName: data.bankAccount?.bankName ?? '',
    }));
  }, [data]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/sellers/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? 'Validation failed');
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['seller', 'me'] });
      toast.success('Business & payout details saved securely');
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">
            {isOnboarding ? 'Business & Payout Onboarding' : 'Business Profile'}
          </h1>
          <p className="text-xs text-muted-foreground">
            Seller Code: <span className="font-mono font-bold">{data?.sellerCode}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {data?.status && <StatusBadge status={data.status} />}
          <Button asChild variant="outline" size="sm">
            <Link href="/seller/kyc">Manage KYC Docs →</Link>
          </Button>
        </div>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Legal Entity &amp; GST Details</CardTitle>
            <CardDescription>
              PAN and bank account numbers are AES-256-GCM encrypted at rest and always masked on
              display.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Legal Entity Name</Label>
              <Input
                value={form.legalName}
                onChange={(e) => setForm({ ...form, legalName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Store / Trade Name</Label>
              <Input
                value={form.tradeName}
                onChange={(e) => setForm({ ...form, tradeName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Business Type</Label>
              <select
                value={form.businessType}
                onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                <option value="PRIVATE_LIMITED">Private Limited</option>
                <option value="LLP">LLP</option>
                <option value="PARTNERSHIP">Partnership</option>
                <option value="PROPRIETORSHIP">Proprietorship</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>GSTIN (15-char)</Label>
              <Input
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                placeholder="27AABCU9603R1ZM"
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                PAN{' '}
                {data?.businessProfile?.panMasked
                  ? `(Saved: ${data.businessProfile.panMasked})`
                  : ''}
              </Label>
              <Input
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                placeholder="AABCU9603R"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>FSSAI License (Optional)</Label>
              <Input
                value={form.fssaiNumber}
                onChange={(e) => setForm({ ...form, fssaiNumber: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Pickup Address</Label>
              <Input
                value={form.pickupAddress}
                onChange={(e) => setForm({ ...form, pickupAddress: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>GST State Code</Label>
              <Input
                value={form.stateCode}
                onChange={(e) => setForm({ ...form, stateCode: e.target.value })}
                placeholder="27"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>PIN Code</Label>
              <Input
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                maxLength={6}
                required
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Settlement Bank Account</CardTitle>
            {data?.bankAccount && (
              <CardDescription>
                Currently linked: {data.bankAccount.bankName} (
                {data.bankAccount.accountNumberMasked})
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Account Holder Name</Label>
              <Input
                value={form.bankAccountHolderName}
                onChange={(e) => setForm({ ...form, bankAccountHolderName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Account Number</Label>
              <Input
                value={form.bankAccountNumber}
                onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
                placeholder="Re-enter full account number"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>IFSC Code</Label>
              <Input
                value={form.ifscCode}
                onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })}
                placeholder="HDFC0000123"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Bank Name</Label>
              <Input
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                required
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" size="lg" isLoading={saving}>
          Save Business &amp; Bank Details
        </Button>
      </form>
    </div>
  );
}
