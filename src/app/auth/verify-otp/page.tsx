'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/shared/toast';

function VerifyOtpInner() {
  const router = useRouter();
  const params = useSearchParams();
  const initialPhone = params.get('phone') ?? '';
  const purpose = (params.get('purpose') as 'REGISTER' | 'LOGIN' | 'RESET_PASSWORD') ?? 'REGISTER';
  const initialDevOtp = params.get('devOtp');

  const [phone, setPhone] = useState(initialPhone);
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(initialDevOtp);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, purpose, otp }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? 'Invalid OTP');
        return;
      }
      toast.success('Mobile number verified!');
      router.push('/');
      router.refresh();
    } catch {
      setError('Failed to verify OTP.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, purpose }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? 'Could not resend OTP');
        return;
      }
      if (json.data?.devOtpPreview) setDevOtp(json.data.devOtpPreview);
      toast.info('New OTP sent');
    } catch {
      setError('Could not resend OTP');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3">
          <BrandLogo href="/" />
          <div>
            <CardTitle className="text-2xl">Verify Mobile OTP</CardTitle>
            <CardDescription className="mt-1">
              Enter the 6-digit code sent to your mobile number.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              {error}
            </div>
          )}

          {devOtp && (
            <div className="mb-4 rounded-xl bg-accent px-3.5 py-2 text-xs font-mono text-accent-foreground">
              Dev Sandbox OTP: <strong>{devOtp}</strong>
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Mobile Number</Label>
              <Input
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="otp">6-digit OTP</Label>
              <Input
                id="otp"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                maxLength={6}
              />
            </div>

            <Button type="submit" className="w-full" isLoading={loading}>
              Verify OTP
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleResend}
              disabled={loading}
            >
              Resend Code
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={null}>
      <VerifyOtpInner />
    </Suspense>
  );
}
