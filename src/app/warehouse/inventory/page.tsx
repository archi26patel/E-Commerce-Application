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

export default async function WarehouseInventoryPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listWarehouseInventory(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Dark Store Inventory</h1>
          <p className="text-sm text-muted-foreground">
            {data.warehouse.name} ({data.warehouse.code})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/warehouse/inventory/inward">+ Inward</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/warehouse/inventory/outward">Outward</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/warehouse/inventory/adjustments">Adjust</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/warehouse/inventory/damaged">Damaged</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/warehouse/inventory/expiry">Expiry</Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{data.inventory.length} Active SKUs</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Bin</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right">Dmg / Exp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.inventory.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs font-semibold">{row.sku}</TableCell>
                  <TableCell>
                    <p className="font-medium">{row.productName}</p>
                    <p className="text-xs text-muted-foreground">{row.sellerName}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{row.binCode ?? '—'}</TableCell>
                  <TableCell className="text-right">{row.totalQuantity}</TableCell>
                  <TableCell className="text-right">
                    <span className="font-bold">{row.availableQuantity}</span>{' '}
                    {row.isLowStock && <Badge variant="destructive">LOW</Badge>}
                  </TableCell>
                  <TableCell className="text-right">{row.reservedQuantity}</TableCell>
                  <TableCell className="text-right text-xs">
                    {row.damagedQuantity} / {row.expiredQuantity}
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
