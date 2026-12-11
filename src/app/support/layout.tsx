'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  AlertOctagon,
  BarChart3,
  History,
  LayoutDashboard,
  MessageSquare,
  RefreshCcw,
  Settings,
  Ticket,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { DashboardShell, type DashboardNavItem } from '@/components/layouts/dashboard-shell';

const SUPPORT_NAV: DashboardNavItem[] = [
  { label: 'Dashboard', href: '/support/dashboard', icon: LayoutDashboard },
  { label: 'Tickets', href: '/support/tickets', icon: Ticket },
  { label: 'Assignments', href: '/support/assignments', icon: UserCheck },
  { label: 'Live Chat', href: '/support/chat', icon: MessageSquare },
  { label: 'Cancellations', href: '/support/cancellations', icon: XCircle },
  { label: 'Refunds', href: '/support/refunds', icon: RefreshCcw },
  { label: 'Escalations', href: '/support/escalations', icon: AlertOctagon },
  { label: 'History', href: '/support/history', icon: History },
  { label: 'Reports', href: '/support/reports', icon: BarChart3 },
  { label: 'Settings', href: '/support/settings', icon: Settings },
];

export default function SupportLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/support/login') {
    return <>{children}</>;
  }
  return (
    <DashboardShell
      portalLabel="Customer Support"
      homeHref="/support/dashboard"
      navItems={SUPPORT_NAV}
      notificationsHref="/support/notifications"
      profileHref="/support/settings"
    >
      {children}
    </DashboardShell>
  );
}
