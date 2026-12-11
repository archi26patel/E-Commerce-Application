import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { StatusBadge } from '@/components/shared/status-badge';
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

export default async function SellerOrdersPage() {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const orders = await SellerService.listMyOrders(user.id);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Seller Orders</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Child Order #</TableHead>
            <TableHead>Dark Store</TableHead>
            <TableHead>Destination</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Total</TableHead>
            <TableHead>Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((ord) => (
            <TableRow key={ord.id}>
              <TableCell className="font-mono font-semibold">
                <Link href={`/seller/orders/${ord.id}`} className="text-primary hover:underline">
                  {ord.childOrderNumber}
                </Link>
              </TableCell>
              <TableCell>{ord.warehouseName}</TableCell>
              <TableCell>
                {ord.customerCity} ({ord.customerPincode})
              </TableCell>
              <TableCell>
                <StatusBadge status={ord.status} />
              </TableCell>
              <TableCell className="tabular-nums font-bold">{formatINR(ord.totalAmount)}</TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {formatIndianDateTime(ord.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
