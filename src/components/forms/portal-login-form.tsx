'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Phone } from 'lucide-react';
import type { SystemRoleCode } from '@/constants';
import { loginSchema, type LoginInput } from '@/schemas/auth';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/shared/toast';

interface PortalLoginFormProps {
  title: string;
  subtitle: string;
  portalLabel?: string;
  portalRoles?: SystemRoleCode[];
  defaultRedirect: string;
  registerHref?: string;
  allowOtpLogin?: boolean;
}

export function PortalLoginForm({
  title,
  subtitle,
  portalLabel,
  portalRoles,
  defaultRedirect,
  registerHref,
  allowOtpLogin = true,
}: PortalLoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next') || defaultRedirect;

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
      portalRoles,
    },
  });

  async function onSubmitPassword(values: LoginInput) {
    setServerError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, portalRoles }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setServerError(json.error?.message ?? 'Failed to sign in');
        return;
      }
      toast.success('Signed in successfully');
      router.push(nextUrl);
      router.refresh();
    } catch {
      setServerError('Network error while signing in. Please retry.');
    }
  }

  async function handleSendOtp() {
    setServerError(null);
    setOtpLoading(true);
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: otpPhone, purpose: 'LOGIN' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setServerError(json.error?.message ?? 'Could not send OTP');
        return;
      }
      setOtpSent(true);
      if (json.data?.devOtpPreview) {
        setDevOtp(json.data.devOtpPreview);
      }
      toast.info('OTP sent to your mobile number');
    } catch {
      setServerError('Unable to dispatch OTP. Please retry.');
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifyOtpLogin() {
    setServerError(null);
    setOtpLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: otpPhone, purpose: 'LOGIN', otp: otpCode }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setServerError(json.error?.message ?? 'OTP verification failed');
        return;
      }
      toast.success('Signed in via OTP');
      router.push(nextUrl);
      router.refresh();
    } catch {
      setServerError('Verification request failed.');
    } finally {
      setOtpLoading(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-3">
          <BrandLogo href="/" portalLabel={portalLabel} />
          <div>
            <CardTitle className="text-2xl">{title}</CardTitle>
            <CardDescription className="mt-1">{subtitle}</CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              {serverError}
            </div>
          )}

          {allowOtpLogin ? (
            <Tabs defaultValue="password">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="password">
                  <Lock className="mr-1.5 h-3.5 w-3.5" />
                  Password
                </TabsTrigger>
                <TabsTrigger value="otp">
                  <Phone className="mr-1.5 h-3.5 w-3.5" />
                  Mobile OTP
                </TabsTrigger>
              </TabsList>

              <TabsContent value="password">
                <form
                  onSubmit={form.handleSubmit(onSubmitPassword)}
                  className="mt-4 space-y-4"
                  noValidate
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="identifier">Email or 10-digit Mobile</Label>
                    <Input
                      id="identifier"
                      placeholder="name@company.in or 9876543210"
                      {...form.register('identifier')}
                    />
                    {form.formState.errors.identifier && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.identifier.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      <Link
                        href="/auth/forgot-password"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter your password"
                        {...form.register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {form.formState.errors.password && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <Button type="submit" className="w-full" isLoading={form.formState.isSubmitting}>
                    Sign In
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="otp">
                <div className="mt-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="otp-phone">10-digit Mobile Number</Label>
                    <Input
                      id="otp-phone"
                      value={otpPhone}
                      onChange={(e) => setOtpPhone(e.target.value)}
                      placeholder="9876543210"
                    />
                  </div>

                  {otpSent && (
                    <div className="space-y-1.5">
                      <Label htmlFor="otp-code">6-digit OTP</Label>
                      <Input
                        id="otp-code"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        maxLength={6}
                      />
                      {devOtp && (
                        <p className="rounded-lg bg-accent px-3 py-1.5 text-xs font-mono text-accent-foreground">
                          Dev Sandbox OTP: <strong>{devOtp}</strong>
                        </p>
                      )}
                    </div>
                  )}

                  {!otpSent ? (
                    <Button
                      type="button"
                      className="w-full"
                      onClick={handleSendOtp}
                      isLoading={otpLoading}
                    >
                      Send Login OTP
                    </Button>
                  ) : (
                    <div className="space-y-2">
                      <Button
                        type="button"
                        className="w-full"
                        onClick={handleVerifyOtpLogin}
                        isLoading={otpLoading}
                      >
                        Verify & Sign In
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full"
                        onClick={handleSendOtp}
                        disabled={otpLoading}
                      >
                        Resend OTP
                      </Button>
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmitPassword)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="identifier">Email or 10-digit Mobile</Label>
                <Input
                  id="identifier"
                  placeholder="operator@quickora.in"
                  {...form.register('identifier')}
                />
                {form.formState.errors.identifier && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.identifier.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    {...form.register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {form.formState.errors.password && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" isLoading={form.formState.isSubmitting}>
                Sign In to {portalLabel ?? 'Portal'}
              </Button>
            </form>
          )}

          {registerHref && (
            <p className="mt-5 text-center text-xs text-muted-foreground">
              New to QUICKORA?{' '}
              <Link href={registerHref} className="font-semibold text-primary hover:underline">
                Create an account
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
