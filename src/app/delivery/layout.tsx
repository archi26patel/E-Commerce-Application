'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  Award,
  History,
  IndianRupee,
  LayoutDashboard,
  LifeBuoy,
  Navigation,
  Star,
  ToggleRight,
  User,
} from 'lucide-react';
import { DashboardShell, type DashboardNavItem } from '@/components/layouts/dashboard-shell';

const DELIVERY_NAV: DashboardNavItem[] = [
  { label: 'Dashboard', href: '/delivery/dashboard', icon: LayoutDashboard },
  { label: 'Availability', href: '/delivery/availability', icon: ToggleRight },
  { label: 'Assignments', href: '/delivery/assignments', icon: Navigation },
  { label: 'History', href: '/delivery/history', icon: History },
  { label: 'Earnings', href: '/delivery/earnings', icon: IndianRupee },
  { label: 'Incentives', href: '/delivery/incentives', icon: Award },
  { label: 'Ratings', href: '/delivery/ratings', icon: Star },
  { label: 'Support', href: '/delivery/support', icon: LifeBuoy },
  { label: 'Profile', href: '/delivery/profile', icon: User },
];

export default function DeliveryLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/delivery/login' || pathname === '/delivery/register') {
    return <>{children}</>;
  }
  return (
    <DashboardShell
      portalLabel="Delivery Partner"
      homeHref="/delivery/dashboard"
      navItems={DELIVERY_NAV}
      notificationsHref="/delivery/notifications"
      profileHref="/delivery/profile"
    >
      {children}
    </DashboardShell>
  );
}
