import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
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

export default async function AdminPaymentsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const data = await AdminFinanceService.listPaymentsAndRefunds();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Payment Ledger</h1>
          <p className="text-sm text-muted-foreground">
            Track Razorpay & COD payment verification statuses across customer orders
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/admin/refunds">Refund Queue ({data.refundQueue.length})</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{data.transactions.length} Order Payment Records</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Payment Status</TableHead>
                <TableHead>Order Status</TableHead>
                <TableHead className="text-right">Total ₹</TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead className="text-right">Inspect</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.transactions.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell className="font-mono text-xs font-semibold">{tx.orderNumber}</TableCell>
                  <TableCell className="text-xs">
                    <p>{tx.customerName}</p>
                    <p className="text-muted-foreground">{tx.customerPhone}</p>
                  </TableCell>
                  <TableCell className="text-xs">{tx.paymentMethod}</TableCell>
                  <TableCell>
                    <StatusBadge status={tx.paymentStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={tx.orderStatus} />
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatINR(tx.totalAmount)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatIndianDateTime(tx.placedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/admin/payments/${tx.id}`}>Details</Link>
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
