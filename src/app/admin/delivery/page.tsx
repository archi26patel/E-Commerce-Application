import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { StatusBadge } from '@/components/shared/status-badge';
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

export default async function AdminDeliveryPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const data = await AdminOperationsService.getDeliveryOverview();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Delivery Fleet & Dispatch Monitor</h1>
        <p className="text-sm text-muted-foreground">
          Monitor last-mile partners and live packed/in-transit hub consignments
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registered Delivery Partners ({data.riders.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rider Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.riders.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-semibold">{r.fullName}</TableCell>
                  <TableCell className="font-mono text-xs">{r.phone}</TableCell>
                  <TableCell className="text-xs">{r.email ?? '—'}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Dispatch Consignments</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Consignment #</TableHead>
                <TableHead>Hub</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.dispatches.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {d.childOrderNumber}
                  </TableCell>
                  <TableCell className="text-xs">
                    {d.warehouseCode} ({d.warehouseCity})
                  </TableCell>
                  <TableCell className="text-xs">
                    {d.recipientName} ({d.pincode})
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatINR(d.totalAmount, false)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={d.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(d.updatedAt)}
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
