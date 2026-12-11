import Link from 'next/link';
import { Bell, LifeBuoy, MapPin, Package, ShieldCheck, User } from 'lucide-react';
import { CustomerService } from '@/modules/customers/customer.service';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KpiCard } from '@/components/shared/kpi-card';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export default async function CustomerAccountDashboard() {
  const user = await requirePortalPageAccess(['CUSTOMER', 'SUPER_ADMIN', 'ADMIN'], '/auth/login');
  const profile = await CustomerService.getProfile(user.id);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Hello, {profile.fullName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {profile.phone} {profile.email ? `• ${profile.email}` : ''}
          </p>
        </div>
        <Badge variant={profile.isPhoneVerified ? 'success' : 'warning'}>
          {profile.isPhoneVerified ? 'Mobile OTP Verified' : 'Verification Pending'}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard title="Orders Placed" value={profile.counts.orders} icon={Package} />
        <KpiCard title="Saved Addresses" value={profile.counts.addresses} icon={MapPin} />
        <KpiCard title="Reviews Submitted" value={profile.counts.reviews} icon={ShieldCheck} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            title: 'My Orders & Tracking',
            desc: 'Track live deliveries, view GST invoices, or manage returns.',
            href: '/account/orders',
            icon: Package,
          },
          {
            title: 'Delivery Addresses',
            desc: 'Manage Home, Work & saved hyperlocal drop pins.',
            href: '/account/addresses',
            icon: MapPin,
          },
          {
            title: 'Profile & Security',
            desc: 'Edit your personal details and account settings.',
            href: '/account/profile',
            icon: User,
          },
          {
            title: 'Customer Support',
            desc: 'Raise delivery, quality, or refund tickets with live chat.',
            href: '/account/support',
            icon: LifeBuoy,
          },
          {
            title: 'Notifications & Preferences',
            desc: 'View alerts and manage SMS, email, and in-app delivery updates.',
            href: '/account/notifications',
            icon: Bell,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.href} href={card.href}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardHeader>
                  <Icon className="h-6 w-6 text-primary" />
                  <CardTitle className="mt-2">{card.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{card.desc}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
