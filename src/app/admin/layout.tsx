'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BadgePercent,
  BarChart3,
  Bell,
  Boxes,
  CreditCard,
  FileText,
  Globe,
  Landmark,
  Layers,
  LayoutDashboard,
  Percent,
  ReceiptIndianRupee,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  TicketPercent,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react';
import { DashboardShell, type DashboardNavItem } from '@/components/layouts/dashboard-shell';

const ADMIN_NAV: DashboardNavItem[] = [
  { label: 'Overview', href: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Customers', href: '/admin/customers', icon: Users },
  { label: 'Sellers & KYC', href: '/admin/sellers', icon: Store },
  { label: 'Products', href: '/admin/products', icon: ShoppingBag },
  { label: 'Categories', href: '/admin/categories', icon: Layers },
  { label: 'Brands', href: '/admin/brands', icon: Tag },
  { label: 'Warehouses', href: '/admin/warehouses', icon: Warehouse },
  { label: 'Inventory', href: '/admin/inventory', icon: Boxes },
  { label: 'Orders', href: '/admin/orders', icon: FileText },
  { label: 'Delivery', href: '/admin/delivery', icon: Truck },
  { label: 'Payments', href: '/admin/payments', icon: CreditCard },
  { label: 'Refunds', href: '/admin/refunds', icon: RotateCcw },
  { label: 'Coupons', href: '/admin/coupons', icon: TicketPercent },
  { label: 'Commissions', href: '/admin/commissions', icon: Percent },
  { label: 'Settlements', href: '/admin/settlements', icon: Landmark },
  { label: 'GST & Tax', href: '/admin/gst', icon: BadgePercent },
  { label: 'Invoices', href: '/admin/invoices', icon: ReceiptIndianRupee },
  { label: 'Roles & RBAC', href: '/admin/roles', icon: ShieldCheck },
  { label: 'Notifications', href: '/admin/notifications', icon: Bell },
  { label: 'Audit Logs', href: '/admin/audit-logs', icon: Activity },
  { label: 'Website CMS', href: '/admin/cms', icon: Globe },
  { label: 'Reports', href: '/admin/reports', icon: BarChart3 },
  { label: 'Settings', href: '/admin/settings', icon: Settings },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }
  return (
    <DashboardShell
      portalLabel="Super Admin"
      homeHref="/admin/dashboard"
      navItems={ADMIN_NAV}
      notificationsHref="/admin/notifications"
      profileHref="/admin/settings"
    >
      {children}
    </DashboardShell>
  );
}
