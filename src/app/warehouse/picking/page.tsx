import Link from 'next/link';
import { OrderStatus } from '@prisma/client';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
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
import { formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function WarehousePickingQueuePage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listFulfillmentOrders(user.id, [
    OrderStatus.PLACED,
    OrderStatus.CONFIRMED,
    OrderStatus.PROCESSING,
    OrderStatus.PICKING,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Order Picking Workbench</h1>
        <p className="text-sm text-muted-foreground">
          {data.warehouse.name} ({data.warehouse.code})
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{data.orders.length} Orders in Picking Queue</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {data.orders.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No orders pending picking.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Consignment #</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Pick Screen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {o.childOrderNumber}
                    </TableCell>
                    <TableCell>{o.itemCount}</TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="text-right">{formatINR(o.totalAmount, false)}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm">
                        <Link href={`/warehouse/picking/${o.id}`}>Open Checklist</Link>
                      </Button>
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
