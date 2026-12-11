import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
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

export default async function DeliveryEarningsPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const data = await DeliveryService.getDashboardData(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Earnings Ledger</h1>
        <p className="text-sm text-muted-foreground">
          Total Credited: <strong>{formatINR(data.partner.totalEarnings)}</strong> across{' '}
          {data.partner.completedDeliveries} completed drops
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Trip-wise Payout Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Earned Date</TableHead>
                <TableHead className="text-right">Base Fee</TableHead>
                <TableHead className="text-right">Distance Fee</TableHead>
                <TableHead className="text-right">Surge / Tip</TableHead>
                <TableHead className="text-right">Total ₹</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recentEarnings.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(e.earnedAt)}
                  </TableCell>
                  <TableCell className="text-right">{formatINR(e.baseFee, false)}</TableCell>
                  <TableCell className="text-right">{formatINR(e.distanceFee, false)}</TableCell>
                  <TableCell className="text-right">
                    {formatINR(e.surgeBonus + e.tipAmount, false)}
                  </TableCell>
                  <TableCell className="text-right font-bold">{formatINR(e.totalAmount)}</TableCell>
                  <TableCell>
                    <StatusBadge status={e.status} />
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
