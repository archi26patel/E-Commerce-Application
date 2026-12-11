import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function SellerSettlementsPage() {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const { settlements, payouts } = await SellerService.getFinancials(user.id);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-extrabold">Settlements &amp; Payouts</h1>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Settlement #</TableHead>
              <TableHead>Gross</TableHead>
              <TableHead>Commission + GST</TableHead>
              <TableHead>Net Payout</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {settlements.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono font-semibold">{s.settlementNumber}</TableCell>
                <TableCell className="tabular-nums">{formatINR(s.grossTotal)}</TableCell>
                <TableCell className="tabular-nums">{formatINR(s.commissionTotal)}</TableCell>
                <TableCell className="tabular-nums font-bold">{formatINR(s.netPayout)}</TableCell>
                <TableCell>
                  <StatusBadge status={s.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-xl font-bold">Bank Payout History</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>UTR Reference</TableHead>
              <TableHead>Account</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Paid At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payouts.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-mono text-xs">{p.utrNumber ?? '-'}</TableCell>
                <TableCell className="font-mono text-xs">{p.bankAccountMasked}</TableCell>
                <TableCell className="tabular-nums font-bold">{formatINR(p.amount)}</TableCell>
                <TableCell>
                  <StatusBadge status={p.status} />
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {formatIndianDateTime(p.paidAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
