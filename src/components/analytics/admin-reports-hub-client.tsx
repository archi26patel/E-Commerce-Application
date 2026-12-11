'use client';

import { useState } from 'react';
import {
  Boxes,
  CreditCard,
  Download,
  IndianRupee,
  ShoppingBag,
  Store,
  Truck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KpiCard } from '@/components/shared/kpi-card';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';
import { formatINR } from '@/utils/format';

export interface ExecutiveAnalyticsDTO {
  windowDays: number;
  generatedAt: string;
  sales: {
    totalOrders: number;
    activeOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    totalGmv: number;
    deliveredGmv: number;
    aov: number;
    statusFunnel: Array<{ status: string; count: number }>;
    topProducts: Array<{ sku: string; productName: string; units: number; revenue: number }>;
    categoryBreakdown: Array<{ category: string; revenue: number }>;
  };
  revenue: {
    commissionEarned: number;
    commissionGst: number;
    sellerPayable: number;
    cgstCollected: number;
    sgstCollected: number;
    igstCollected: number;
    totalTaxCollected: number;
    totalRefundsRupees: number;
    takeRatePct: number;
    ledgerSummary: Array<{ entryType: string; credit: number; debit: number }>;
  };
  sellers: Array<{
    sellerId: string;
    sellerCode: string;
    storeName: string;
    status: string;
    consignmentCount: number;
    deliveredCount: number;
    fulfillmentRatePct: number;
    gmv: number;
    commissionPaid: number;
    netPayable: number;
  }>;
  customers: {
    totalCustomers: number;
    orderingCustomers: number;
    repeatBuyers: number;
    repeatRatePct: number;
    topCustomers: Array<{
      customerId: string;
      fullName: string;
      phone: string;
      orderCount: number;
      lifetimeSpend: number;
    }>;
  };
  delivery: {
    totalAssignments: number;
    completedCount: number;
    completionRatePct: number;
    avgDeliveryMinutes: number;
    onlinePartnersCount: number;
    totalPartnersCount: number;
    totalRiderPayouts: number;
    partners: Array<{
      partnerCode: string;
      fullName: string;
      isOnline: boolean;
      completedDeliveries: number;
      totalEarnings: number;
      ratingAvg: number;
    }>;
  };
  inventory: {
    totalAvailableUnits: number;
    totalReservedUnits: number;
    totalDamagedUnits: number;
    totalExpiredUnits: number;
    expiringBatchesSoonCount: number;
    totalStockValue: number;
    movementCounts: Array<{ movementType: string; count: number }>;
    warehouses: Array<{
      warehouseId: string;
      code: string;
      name: string;
      city: string;
      status: string;
      orderCount: number;
      availableUnits: number;
      reservedUnits: number;
      damagedUnits: number;
      expiredUnits: number;
      lowStockSkus: number;
      stockValue: number;
    }>;
  };
  payments: {
    onlineTransactionsTotal: number;
    capturedOnline: number;
    failedOnline: number;
    onlineSuccessRatePct: number;
    totalRefundsCount: number;
    totalRefundsRupees: number;
    methodMix: Array<{ method: string; orderCount: number; totalAmount: number }>;
  };
}

type TabKey = 'sales' | 'revenue' | 'sellers' | 'customers' | 'delivery' | 'inventory' | 'payments';

export function AdminReportsHubClient({
  initialData,
  defaultTab = 'sales',
  heading = 'Enterprise Analytics & Exports Hub',
}: {
  initialData: ExecutiveAnalyticsDTO;
  defaultTab?: TabKey;
  heading?: string;
}) {
  const [data, setData] = useState<ExecutiveAnalyticsDTO>(initialData);
  const [tab, setTab] = useState<TabKey>(defaultTab);
  const [loading, setLoading] = useState(false);

  async function switchWindow(days: number) {
    setLoading(true);
    try {
      const res = await apiRequest<{ analytics: ExecutiveAnalyticsDTO }>(
        `/api/analytics?days=${days}`
      );
      setData(res.analytics);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to refresh analytics');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{heading}</h1>
          <p className="text-xs text-muted-foreground">
            Live database aggregations across last {data.windowDays} days · CSV export per domain
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[7, 30, 90].map((d) => (
            <Button
              key={d}
              size="sm"
              variant={data.windowDays === d ? 'default' : 'outline'}
              disabled={loading}
              onClick={() => switchWindow(d)}
            >
              {d}D
            </Button>
          ))}
          <Button asChild size="sm" variant="outline">
            <a href={`/api/analytics?domain=${tab}&days=${data.windowDays}&format=csv`}>
              <Download className="mr-1.5 h-4 w-4" /> Export {tab.toUpperCase()} CSV
            </a>
          </Button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Active GMV"
          value={formatINR(data.sales.totalGmv)}
          subtitle={`${data.sales.activeOrders} orders · AOV ${formatINR(data.sales.aov)}`}
          icon={ShoppingBag}
        />
        <KpiCard
          title="Commission & Tax"
          value={formatINR(data.revenue.commissionEarned)}
          subtitle={`Take-rate ${data.revenue.takeRatePct}% · GST ${formatINR(data.revenue.totalTaxCollected)}`}
          icon={IndianRupee}
        />
        <KpiCard
          title="Delivery Fleet SLA"
          value={`${data.delivery.avgDeliveryMinutes} min`}
          subtitle={`${data.delivery.completionRatePct}% completion · ${data.delivery.onlinePartnersCount}/${data.delivery.totalPartnersCount} online`}
          icon={Truck}
        />
        <KpiCard
          title="Inventory Asset Value"
          value={formatINR(data.inventory.totalStockValue)}
          subtitle={`${data.inventory.totalAvailableUnits} units avail · ${data.inventory.expiringBatchesSoonCount} expiring soon`}
          icon={Boxes}
        />
      </div>

      {/* Domain Tab Selector */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['sales', 'Sales & Products', ShoppingBag],
            ['revenue', 'Revenue & GST', IndianRupee],
            ['sellers', 'Seller Performance', Store],
            ['customers', 'Customer LTV', Users],
            ['delivery', 'Delivery SLA', Truck],
            ['inventory', 'Warehouse Stock', Boxes],
            ['payments', 'Payments Mix', CreditCard],
          ] as Array<[TabKey, string, typeof ShoppingBag]>
        ).map(([key, label, Icon]) => (
          <Button
            key={key}
            size="sm"
            variant={tab === key ? 'default' : 'outline'}
            onClick={() => setTab(key)}
          >
            <Icon className="mr-1.5 h-3.5 w-3.5" /> {label}
          </Button>
        ))}
      </div>

      {tab === 'sales' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top SKUs by Revenue</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">Units</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.sales.topProducts.map((p) => (
                    <tr key={p.sku}>
                      <td className="py-2 pr-3 font-mono font-bold">{p.sku}</td>
                      <td className="py-2 pr-3">{p.productName}</td>
                      <td className="py-2 pr-3">{p.units}</td>
                      <td className="py-2 text-right font-semibold">{formatINR(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Category Mix &amp; Status Funnel</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-2">
                {data.sales.categoryBreakdown.map((c) => (
                  <div
                    key={c.category}
                    className="flex items-center justify-between rounded border border-border px-3 py-2"
                  >
                    <span className="font-semibold">{c.category}</span>
                    <span className="font-bold text-primary">{formatINR(c.revenue)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-border pt-3">
                <p className="mb-2 font-semibold text-muted-foreground">Order Lifecycle Counts</p>
                <div className="flex flex-wrap gap-2">
                  {data.sales.statusFunnel.map((s) => (
                    <span
                      key={s.status}
                      className="rounded-lg border border-border px-2.5 py-1 font-medium"
                    >
                      {s.status}: <strong>{s.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'revenue' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">GST &amp; Tax Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">CGST Collected</span>
                <span className="font-bold">{formatINR(data.revenue.cgstCollected)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">SGST Collected</span>
                <span className="font-bold">{formatINR(data.revenue.sgstCollected)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">IGST Collected</span>
                <span className="font-bold">{formatINR(data.revenue.igstCollected)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2">
                <span className="font-semibold">Marketplace Commission GST</span>
                <span className="font-bold">{formatINR(data.revenue.commissionGst)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold">Net Seller Payable Accrued</span>
                <span className="font-bold text-primary">
                  {formatINR(data.revenue.sellerPayable)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Financial Ledger Totals</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3">Ledger Type</th>
                    <th className="py-2 pr-3 text-right">Credits</th>
                    <th className="py-2 text-right">Debits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.revenue.ledgerSummary.map((l) => (
                    <tr key={l.entryType}>
                      <td className="py-2 pr-3 font-mono font-semibold">{l.entryType}</td>
                      <td className="py-2 pr-3 text-right text-emerald-600">
                        {formatINR(l.credit)}
                      </td>
                      <td className="py-2 text-right text-rose-600">{formatINR(l.debit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'sellers' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Seller Scorecards</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Store Name</th>
                  <th className="py-2 pr-3">Consignments</th>
                  <th className="py-2 pr-3">Delivery %</th>
                  <th className="py-2 pr-3 text-right">GMV</th>
                  <th className="py-2 pr-3 text-right">Commission</th>
                  <th className="py-2 text-right">Net Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.sellers.map((s) => (
                  <tr key={s.sellerId}>
                    <td className="py-2 pr-3 font-mono font-bold">{s.sellerCode}</td>
                    <td className="py-2 pr-3 font-semibold">{s.storeName}</td>
                    <td className="py-2 pr-3">{s.consignmentCount}</td>
                    <td className="py-2 pr-3">{s.fulfillmentRatePct}%</td>
                    <td className="py-2 pr-3 text-right">{formatINR(s.gmv)}</td>
                    <td className="py-2 pr-3 text-right">{formatINR(s.commissionPaid)}</td>
                    <td className="py-2 text-right font-bold text-primary">
                      {formatINR(s.netPayable)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === 'customers' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Customer Cohorts ({data.customers.orderingCustomers}/{data.customers.totalCustomers}{' '}
              buyers · {data.customers.repeatRatePct}% repeat)
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Orders</th>
                  <th className="py-2 text-right">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.customers.topCustomers.map((c) => (
                  <tr key={c.customerId}>
                    <td className="py-2 pr-3 font-semibold">{c.fullName}</td>
                    <td className="py-2 pr-3 font-mono">{c.phone}</td>
                    <td className="py-2 pr-3">{c.orderCount}</td>
                    <td className="py-2 text-right font-bold text-primary">
                      {formatINR(c.lifetimeSpend)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === 'delivery' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Delivery Fleet &amp; Partner SLA Leaderboard</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Partner Code</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Completed</th>
                  <th className="py-2 pr-3">Rating</th>
                  <th className="py-2 text-right">Lifetime Earnings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.delivery.partners.map((p) => (
                  <tr key={p.partnerCode}>
                    <td className="py-2 pr-3 font-mono font-bold">{p.partnerCode}</td>
                    <td className="py-2 pr-3 font-semibold">{p.fullName}</td>
                    <td className="py-2 pr-3">{p.isOnline ? 'ONLINE' : 'OFFLINE'}</td>
                    <td className="py-2 pr-3">{p.completedDeliveries}</td>
                    <td className="py-2 pr-3">{p.ratingAvg} / 5</td>
                    <td className="py-2 text-right font-bold text-primary">
                      {formatINR(p.totalEarnings)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === 'inventory' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dark Store Capacity &amp; Shrinkage</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Store</th>
                  <th className="py-2 pr-3">Available</th>
                  <th className="py-2 pr-3">Reserved</th>
                  <th className="py-2 pr-3">Damaged / Expired</th>
                  <th className="py-2 pr-3">Low SKUs</th>
                  <th className="py-2 text-right">Inventory Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.inventory.warehouses.map((w) => (
                  <tr key={w.warehouseId}>
                    <td className="py-2 pr-3 font-semibold">
                      {w.name} ({w.code})
                    </td>
                    <td className="py-2 pr-3 font-bold">{w.availableUnits}</td>
                    <td className="py-2 pr-3">{w.reservedUnits}</td>
                    <td className="py-2 pr-3 text-rose-600">
                      {w.damagedUnits} / {w.expiredUnits}
                    </td>
                    <td className="py-2 pr-3">{w.lowStockSkus}</td>
                    <td className="py-2 text-right font-bold">{formatINR(w.stockValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {tab === 'payments' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Payment Conversion ({data.payments.onlineSuccessRatePct}% Razorpay Capture Success ·{' '}
              {data.payments.totalRefundsCount} Refunds)
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Orders</th>
                  <th className="py-2 text-right">Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.payments.methodMix.map((m) => (
                  <tr key={m.method}>
                    <td className="py-2 pr-3 font-mono font-bold">{m.method}</td>
                    <td className="py-2 pr-3">{m.orderCount}</td>
                    <td className="py-2 text-right font-bold">{formatINR(m.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
