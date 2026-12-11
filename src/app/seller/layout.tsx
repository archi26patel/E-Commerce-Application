'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  IndianRupee,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Store,
  Warehouse,
} from 'lucide-react';
import { DashboardShell, type DashboardNavItem } from '@/components/layouts/dashboard-shell';

const SELLER_NAV: DashboardNavItem[] = [
  { label: 'Dashboard', href: '/seller/dashboard', icon: LayoutDashboard },
  { label: 'Products', href: '/seller/products', icon: Package },
  { label: 'Inventory', href: '/seller/inventory', icon: Boxes },
  { label: 'Warehouses', href: '/seller/warehouses', icon: Warehouse },
  { label: 'Orders', href: '/seller/orders', icon: ShoppingCart },
  { label: 'Commissions', href: '/seller/commissions', icon: IndianRupee },
  { label: 'Settlements', href: '/seller/settlements', icon: Store },
  { label: 'Reports', href: '/seller/reports', icon: BarChart3 },
  { label: 'Settings', href: '/seller/settings', icon: Settings },
];

export default function SellerLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/seller/login' || pathname === '/seller/register') {
    return <>{children}</>;
  }
  return (
    <DashboardShell
      portalLabel="Seller Portal"
      homeHref="/seller/dashboard"
      navItems={SELLER_NAV}
      notificationsHref="/seller/notifications"
      profileHref="/seller/profile"
    >
      {children}
    </DashboardShell>
  );
}
