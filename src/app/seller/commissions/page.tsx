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
import { formatINR } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function SellerCommissionsPage() {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const { commissions } = await SellerService.getFinancials(user.id);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Commission Ledger</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Consignment #</TableHead>
            <TableHead>Gross Amount</TableHead>
            <TableHead>Commission</TableHead>
            <TableHead>GST on Fee</TableHead>
            <TableHead>Net Payable</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {commissions.map((c) => (
            <TableRow key={c.id}>
              <TableCell className="font-mono font-semibold">{c.childOrderNumber}</TableCell>
              <TableCell className="tabular-nums">{formatINR(c.grossAmount)}</TableCell>
              <TableCell className="tabular-nums">
                {formatINR(c.commissionAmount)} ({c.commissionRate}%)
              </TableCell>
              <TableCell className="tabular-nums">{formatINR(c.gstOnCommission)}</TableCell>
              <TableCell className="tabular-nums font-bold text-primary">
                {formatINR(c.netSellerPayable)}
              </TableCell>
              <TableCell>
                <StatusBadge status={c.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
