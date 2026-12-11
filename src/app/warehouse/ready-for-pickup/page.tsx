import Link from 'next/link';
import { OrderStatus } from '@prisma/client';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { StatusBadge } from '@/components/shared/status-badge';
import { AssignRiderButton } from '@/components/shared/assign-rider-button';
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

export default async function WarehouseReadyForPickupPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listFulfillmentOrders(user.id, [
    OrderStatus.READY_FOR_PICKUP,
    OrderStatus.ASSIGNED_TO_DELIVERY,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Dispatch Bay — Ready for Pickup</h1>
        <p className="text-sm text-muted-foreground">
          {data.warehouse.name} ({data.warehouse.code})
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{data.orders.length} Staged Consignments</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {data.orders.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">Dispatch bay is currently clear.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Consignment #</TableHead>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead className="text-right">Inspect</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {o.childOrderNumber}
                    </TableCell>
                    <TableCell className="text-xs">
                      {o.recipientName} ({o.pincode})
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="text-right">{formatINR(o.totalAmount, false)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatIndianDateTime(o.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {o.status === 'READY_FOR_PICKUP' && (
                          <AssignRiderButton fulfillmentOrderId={o.id} />
                        )}
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/warehouse/packing/${o.id}`}>View</Link>
                        </Button>
                      </div>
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
