import Link from 'next/link';
import { Download } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function WarehouseReportsPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const dash = await WarehouseService.getDashboardData(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Dark Store Performance & Shrinkage</h1>
          <p className="text-sm text-muted-foreground">
            {dash.warehouse.name} ({dash.warehouse.code})
          </p>
        </div>
        <Button asChild size="sm">
          <a href="/api/warehouse/reports">
            <Download className="mr-1.5 h-4 w-4" /> Export Movement Ledger CSV
          </a>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Operational Health Snapshot</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground">Available Units</p>
            <p className="text-2xl font-bold">{dash.kpis.totalAvailableUnits}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Reserved in Active Orders</p>
            <p className="text-2xl font-bold">{dash.kpis.totalReservedUnits}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Low Stock / Expired Alerts</p>
            <p className="text-2xl font-bold">
              {dash.kpis.lowStockCount} / {dash.kpis.expiredCount}
            </p>
          </div>
        </CardContent>
      </Card>

      <div>
        <Button asChild variant="outline" size="sm">
          <Link href="/warehouse/inventory/history">View Full Stock Movement History</Link>
        </Button>
      </div>
    </div>
  );
}
