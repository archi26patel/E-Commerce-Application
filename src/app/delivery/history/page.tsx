import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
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
import { formatIndianDateTime, formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function DeliveryHistoryPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const history = await DeliveryService.getHistory(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Delivery Trip History</h1>
        <p className="text-sm text-muted-foreground">Completed, rejected & active trips</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{history.length} Recorded Trips</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Dark Store</TableHead>
                <TableHead>Drop Zone</TableHead>
                <TableHead className="text-right">Distance</TableHead>
                <TableHead className="text-right">Payout</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Open</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {h.childOrderNumber}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{h.warehouseCode}</TableCell>
                  <TableCell className="text-xs">{h.dropZone}</TableCell>
                  <TableCell className="text-right text-xs">{h.distanceKm} km</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatINR(h.payoutAmount, false)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={h.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(h.deliveredAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/delivery/assignments/${h.id}`}>Details</Link>
                    </Button>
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
