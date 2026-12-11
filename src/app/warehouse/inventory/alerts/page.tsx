import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { Badge } from '@/components/ui/badge';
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

export const dynamic = 'force-dynamic';

export default async function WarehouseAlertsPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const [invData, batchData] = await Promise.all([
    WarehouseService.listWarehouseInventory(user.id),
    WarehouseService.listBatches(user.id),
  ]);

  const lowStock = invData.inventory.filter((i) => i.isLowStock);
  const expiring = batchData.batches.filter(
    (b) => !b.isExpiredWriteOff && b.daysLeft !== null && b.daysLeft <= 14
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Low-Stock & Expiry Alerts</h1>
          <p className="text-sm text-muted-foreground">
            {invData.warehouse.name} ({invData.warehouse.code})
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm">
            <Link href="/warehouse/inventory/inward">Replenish Stock</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/warehouse/inventory/expiry">Manage Expiry</Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Low-Stock Threshold Breaches ({lowStock.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {lowStock.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              All dark store SKUs are healthy above reorder levels.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Bin</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead className="text-right">Reorder At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStock.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-mono text-xs font-semibold">{i.sku}</TableCell>
                    <TableCell>{i.productName}</TableCell>
                    <TableCell className="font-mono text-xs">{i.binCode ?? '—'}</TableCell>
                    <TableCell className="text-right font-bold text-destructive">
                      {i.availableQuantity}
                    </TableCell>
                    <TableCell className="text-right">{i.reorderLevel}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Near-Expiry / Expired Batches ({expiring.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {expiring.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No expiring batches within 14 days.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expiring.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs font-semibold">{b.batchNumber}</TableCell>
                    <TableCell>{b.productName}</TableCell>
                    <TableCell className="font-mono text-xs">{b.expiryDate}</TableCell>
                    <TableCell>
                      <Badge variant={b.daysLeft! <= 0 ? 'destructive' : 'outline'}>
                        {b.daysLeft! <= 0 ? 'EXPIRED' : `${b.daysLeft}d left`}
                      </Badge>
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
