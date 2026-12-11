'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  Boxes,
  IndianRupee,
  PackageCheck,
  ShoppingCart,
  Store,
  Users,
} from 'lucide-react';
import { KpiCard } from '@/components/shared/kpi-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatIndianDateTime, formatINR } from '@/utils/format';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

export interface AdminDashboardData {
  kpis: {
    gmv: number;
    netCommissionRevenue: number;
    totalOrders: number;
    activeOrdersCount: number;
    pendingKycCount: number;
    pendingProductsCount: number;
    customerCount: number;
    activeSellersCount: number;
  };
  timeSeries: Array<{ date: string; gmv: number; orders: number }>;
  warehousePerformance: Array<{
    id: string;
    code: string;
    name: string;
    city: string;
    status: string;
    orderCount: number;
    gmv: number;
  }>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    resourceType: string;
    actorRole: string | null;
    createdAt: string;
  }>;
}

export function AdminDashboardClient({ initialData }: { initialData: AdminDashboardData }) {
  const [data, setData] = useState(initialData);
  const [days, setDays] = useState(30);
  const [loadingRange, setLoadingRange] = useState(false);

  async function switchRange(nextDays: number) {
    setDays(nextDays);
    setLoadingRange(true);
    try {
      const next = await adminRequest<AdminDashboardData>(`/api/admin/dashboard?days=${nextDays}`);
      setData(next);
    } catch (err) {
      toast.error('Could not refresh analytics', (err as Error).message);
    } finally {
      setLoadingRange(false);
    }
  }

  const maxGmv = Math.max(...data.timeSeries.map((d) => d.gmv), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            Platform Command Center
          </h1>
          <p className="text-sm text-muted-foreground">
            Live multi-vendor GMV, dark store fulfillment SLA, and governance queues
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[7, 30, 90].map((windowDays) => (
            <Button
              key={windowDays}
              size="sm"
              variant={days === windowDays ? 'default' : 'outline'}
              disabled={loadingRange}
              onClick={() => switchRange(windowDays)}
            >
              {windowDays}D
            </Button>
          ))}
          <Button asChild size="sm" variant="outline">
            <a href={`/api/admin/reports?days=${days}&format=csv`}>Export CSV</a>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          title={`GMV (${days}D)`}
          value={formatINR(data.kpis.gmv, false)}
          subtitle={`${data.kpis.totalOrders} total orders`}
          icon={IndianRupee}
        />
        <KpiCard
          title="Commission Rev"
          value={formatINR(data.kpis.netCommissionRevenue, false)}
          subtitle="Marketplace take + GST"
          icon={PackageCheck}
        />
        <KpiCard
          title="Active Orders"
          value={data.kpis.activeOrdersCount}
          subtitle="In picking/delivery pipeline"
          icon={ShoppingCart}
        />
        <KpiCard
          title="Pending KYC"
          value={data.kpis.pendingKycCount}
          subtitle="Sellers awaiting approval"
          icon={AlertTriangle}
        />
        <KpiCard
          title="SKU Queue"
          value={data.kpis.pendingProductsCount}
          subtitle="Products pending review"
          icon={Boxes}
        />
        <KpiCard
          title="Ecosystem"
          value={data.kpis.customerCount}
          subtitle={`${data.kpis.activeSellersCount} active sellers`}
          icon={Users}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Daily GMV Trend ({days} Days)</CardTitle>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="ghost">
                <Link href="/admin/sellers">Review KYC</Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href="/admin/products/approvals">Review SKUs</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {data.timeSeries.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No completed orders recorded in the selected {days}-day window.
              </p>
            ) : (
              <div className="space-y-3">
                {data.timeSeries.slice(-10).map((point) => (
                  <div key={point.date} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-mono text-muted-foreground">{point.date}</span>
                      <span className="font-semibold">
                        {formatINR(point.gmv, false)} ({point.orders} orders)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${Math.max(4, Math.round((point.gmv / maxGmv) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Recent Governance Activity</CardTitle>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/audit-logs">All Logs</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentAuditLogs.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">No audit entries yet.</p>
            ) : (
              <ul className="space-y-3">
                {data.recentAuditLogs.map((log) => (
                  <li key={log.id} className="flex items-start gap-2.5 border-b border-border/60 pb-2.5 last:border-0">
                    <Activity className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="truncate font-semibold text-foreground">{log.action}</p>
                      <p className="text-muted-foreground">
                        {log.actorRole ?? 'SYSTEM'} · {log.resourceType}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatIndianDateTime(log.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Store className="h-4 w-4 text-primary" /> Dark Store Performance
          </CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/warehouses">Manage Dark Stores</Link>
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Dark Store</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Fulfillments</TableHead>
                <TableHead className="text-right">GMV</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.warehousePerformance.map((wh) => (
                <TableRow key={wh.id}>
                  <TableCell className="font-mono text-xs font-semibold">{wh.code}</TableCell>
                  <TableCell>
                    <Link href={`/admin/warehouses/${wh.id}`} className="font-medium hover:underline">
                      {wh.name}
                    </Link>
                  </TableCell>
                  <TableCell>{wh.city}</TableCell>
                  <TableCell>
                    <StatusBadge status={wh.status} />
                  </TableCell>
                  <TableCell className="text-right">{wh.orderCount}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatINR(wh.gmv, false)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
