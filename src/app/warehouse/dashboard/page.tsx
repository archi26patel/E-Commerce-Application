import Link from 'next/link';
import { AlertTriangle, Boxes, ClipboardCheck, PackagePlus } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { KpiCard } from '@/components/shared/kpi-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { LiveTrackerListener } from '@/components/shared/live-tracker-listener';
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

export const dynamic = 'force-dynamic';

export default async function WarehouseDashboardPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.getDashboardData(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{data.warehouse.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs text-muted-foreground">
              {data.warehouse.code} · {data.warehouse.city} · Role: {data.staffRole}
            </p>
            <LiveTrackerListener channel={`warehouse:${data.warehouse.id}`} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/warehouse/inventory/inward">+ Record Inward</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/warehouse/picking">Picking Queue</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Incoming Orders"
          value={data.kpis.incomingCount}
          subtitle={`${data.kpis.pickingCount} currently picking`}
          icon={ClipboardCheck}
        />
        <KpiCard
          title="Ready for Pickup"
          value={data.kpis.readyForPickupCount}
          subtitle={`${data.kpis.packedCount} packed awaiting bay`}
          icon={PackagePlus}
        />
        <KpiCard
          title="Available Stock"
          value={data.kpis.totalAvailableUnits}
          subtitle={`${data.kpis.totalReservedUnits} units reserved`}
          icon={Boxes}
        />
        <KpiCard
          title="Stock Alerts"
          value={data.kpis.lowStockCount + data.kpis.expiringSoonCount}
          subtitle={`${data.kpis.expiredCount} expired batches`}
          icon={AlertTriangle}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Active Fulfillment Queue</CardTitle>
            <Button asChild size="sm" variant="outline">
              <Link href="/warehouse/orders/incoming">View Queue</Link>
            </Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {data.orders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                All caught up! No active orders pending picking or packing.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Consignment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead className="text-right">Open</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.orders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {o.childOrderNumber}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={o.status} />
                      </TableCell>
                      <TableCell className="text-right">{formatINR(o.totalAmount, false)}</TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/warehouse/picking/${o.id}`}>Process</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Recent Stock Movements</CardTitle>
            <Button asChild size="sm" variant="outline">
              <Link href="/warehouse/inventory/history">Full Ledger</Link>
            </Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {data.recentMovements.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">No stock movements logged yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Delta</TableHead>
                    <TableHead>Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentMovements.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-mono text-xs">{m.sku}</TableCell>
                      <TableCell className="text-xs font-medium">{m.movementType}</TableCell>
                      <TableCell className="text-right font-mono font-bold">
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatIndianDateTime(m.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
