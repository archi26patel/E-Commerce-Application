import { Download } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function SellerReportsPage() {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const dashboard = await SellerService.getDashboardStats(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Sales &amp; Tax Reports</h1>
          <p className="text-sm text-muted-foreground">
            Export real database consignment &amp; GST totals in CSV format.
          </p>
        </div>
        <Button asChild>
          <a href="/api/sellers/me/reports?format=csv">
            <Download className="h-4 w-4" />
            Download Sales CSV
          </a>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Performance Summary</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-muted-foreground">Total Gross Sales</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums">
              {formatINR(dashboard.kpis.grossSales)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Approved Products</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums">
              {dashboard.kpis.approvedProducts}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Net Settled Payable</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums text-primary">
              {formatINR(dashboard.kpis.netPayableTotal)}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
