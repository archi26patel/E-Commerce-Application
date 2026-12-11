import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminUsersService } from '@/modules/admin/admin-users.service';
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

export default async function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const { id } = await params;
  const customer = await AdminUsersService.getCustomerDetail(id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-1 px-0">
            <Link href="/admin/customers">
              <ArrowLeft className="mr-1 h-4 w-4" /> Back to Customers
            </Link>
          </Button>
          <h1 className="font-display text-2xl font-extrabold">
            {customer.profile?.fullName ?? 'Quickora Customer'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {customer.phone} · {customer.email ?? 'No email'}
          </p>
        </div>
        <StatusBadge status={customer.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Saved Addresses ({customer.addresses.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {customer.addresses.length === 0 ? (
              <p className="text-muted-foreground">No saved delivery addresses.</p>
            ) : (
              customer.addresses.map((a) => (
                <div key={a.id} className="rounded-xl border border-border p-3">
                  <p className="font-semibold">
                    {a.label} — {a.recipientName} ({a.phone})
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {a.line1}, {a.city}, {a.state} {a.pincode}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Orders ({customer.orders.length})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {customer.orders.length === 0 ? (
              <p className="text-sm text-muted-foreground">No orders placed yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order #</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customer.orders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                          {o.orderNumber}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={o.status} />
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatINR(o.totalAmount, false)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatIndianDateTime(o.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
