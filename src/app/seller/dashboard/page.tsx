import Link from 'next/link';
import { Boxes, IndianRupee, Package, ShoppingCart } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { KpiCard } from '@/components/shared/kpi-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function SellerDashboardPage() {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const data = await SellerService.getDashboardStats(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            {data.seller.storeName}
          </h1>
          <p className="text-xs text-muted-foreground">
            Merchant ID: <span className="font-mono font-semibold">{data.seller.sellerCode}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={data.seller.status} />
          <Button asChild size="sm">
            <Link href="/seller/products/new">+ Add Product</Link>
          </Button>
        </div>
      </div>

      {data.seller.status !== 'ACTIVE' && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300">
          Your seller account status is <strong>{data.seller.status}</strong>. Complete{' '}
          <Link href="/seller/onboarding" className="font-bold underline">
            Business Onboarding
          </Link>{' '}
          and{' '}
          <Link href="/seller/kyc" className="font-bold underline">
            KYC Verification
          </Link>{' '}
          to unlock product publishing.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Gross Sales"
          value={formatINR(data.kpis.grossSales, false)}
          subtitle={`${data.kpis.totalOrders} total consignments`}
          icon={IndianRupee}
        />
        <KpiCard
          title="Active Products"
          value={`${data.kpis.approvedProducts}/${data.kpis.productCount}`}
          subtitle="Approved catalog SKUs"
          icon={Package}
        />
        <KpiCard
          title="Dark Store Stock"
          value={data.kpis.availableUnits}
          subtitle={`${data.kpis.reservedUnits} reserved in orders`}
          icon={Boxes}
        />
        <KpiCard
          title="Pending Fulfillment"
          value={data.kpis.pendingOrders}
          subtitle={`Net settled: ${formatINR(data.kpis.netPayableTotal, false)}`}
          icon={ShoppingCart}
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Recent Consignments</CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link href="/seller/orders">View All Orders</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {data.recentOrders.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No seller orders received yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Consignment #</TableHead>
                  <TableHead>Dark Store</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentOrders.map((ord) => (
                  <TableRow key={ord.id}>
                    <TableCell className="font-mono font-semibold">
                      <Link
                        href={`/seller/orders/${ord.id}`}
                        className="text-primary hover:underline"
                      >
                        {ord.childOrderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{ord.warehouseName}</TableCell>
                    <TableCell>{ord.itemCount}</TableCell>
                    <TableCell>
                      <StatusBadge status={ord.status} />
                    </TableCell>
                    <TableCell className="tabular-nums font-bold">
                      {formatINR(ord.totalAmount)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatIndianDateTime(ord.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
