'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ClipboardCheck,
  LayoutDashboard,
  MapPin,
  PackageCheck,
  PackagePlus,
  Settings,
  Users,
} from 'lucide-react';
import { DashboardShell, type DashboardNavItem } from '@/components/layouts/dashboard-shell';

const WAREHOUSE_NAV: DashboardNavItem[] = [
  { label: 'Dashboard', href: '/warehouse/dashboard', icon: LayoutDashboard },
  { label: 'Incoming Orders', href: '/warehouse/orders/incoming', icon: ClipboardCheck },
  { label: 'Order Picking', href: '/warehouse/picking', icon: PackageCheck },
  { label: 'Packing & Dispatch', href: '/warehouse/packing', icon: PackagePlus },
  { label: 'Inventory', href: '/warehouse/inventory', icon: Boxes },
  { label: 'Stock Transfers', href: '/warehouse/inventory/transfers', icon: ArrowLeftRight },
  { label: 'Alerts & Expiry', href: '/warehouse/inventory/alerts', icon: AlertTriangle },
  { label: 'Storage Bins', href: '/warehouse/locations', icon: MapPin },
  { label: 'Staff', href: '/warehouse/staff', icon: Users },
  { label: 'Reports', href: '/warehouse/reports', icon: BarChart3 },
  { label: 'Settings', href: '/warehouse/settings', icon: Settings },
];

export default function WarehouseLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/warehouse/login') {
    return <>{children}</>;
  }
  return (
    <DashboardShell
      portalLabel="Dark Store Ops"
      homeHref="/warehouse/dashboard"
      navItems={WAREHOUSE_NAV}
      notificationsHref="/warehouse/notifications"
      profileHref="/warehouse/profile"
    >
      {children}
    </DashboardShell>
  );
}
