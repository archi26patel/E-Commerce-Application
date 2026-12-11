import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatIndianDateTime } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function WarehouseInventoryHistoryPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listMovements(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Immutable Inventory Movement Ledger</h1>
        <p className="text-sm text-muted-foreground">
          {data.warehouse.name} ({data.warehouse.code})
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{data.movements.length} Logged Movements</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>SKU / Product</TableHead>
                <TableHead className="text-right">Delta</TableHead>
                <TableHead className="text-right">Before → After</TableHead>
                <TableHead>Reference / Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.movements.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(m.createdAt)}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold">{m.movementType}</TableCell>
                  <TableCell>
                    <p className="font-medium">{m.productName}</p>
                    <p className="font-mono text-xs text-muted-foreground">{m.sku}</p>
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold">
                    {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {m.beforeAvailable} → {m.afterAvailable}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {m.referenceId ? `${m.referenceId}: ` : ''}
                    {m.notes}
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
