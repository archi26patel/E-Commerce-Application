import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminFinanceService } from '@/modules/admin/admin-finance.service';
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

export default async function AdminInvoicesPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const [gstConfig, invoices] = await Promise.all([
    AdminFinanceService.getGstConfig(),
    prisma.invoice.findMany({
      orderBy: { issuedAt: 'desc' },
      take: 100,
      include: {
        order: { select: { id: true, orderNumber: true } },
        seller: { select: { storeName: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">GST Tax Invoice Registry</h1>
          <p className="text-sm text-muted-foreground">
            GST Entity: {gstConfig.platformLegalName} · GSTIN {gstConfig.platformGstin} · Prefix{' '}
            {gstConfig.invoicePrefix}
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/admin/gst">Configure GST Rules</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{invoices.length} Generated GST Tax Invoices</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {invoices.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              Invoices generate automatically upon order delivery completion.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Order #</TableHead>
                  <TableHead>Seller</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Taxable</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead className="text-right">View</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {inv.invoiceNumber}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      <Link href={`/admin/orders/${inv.order.id}`} className="hover:underline">
                        {inv.order.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">{inv.seller.storeName}</TableCell>
                    <TableCell className="text-xs">{inv.customerName}</TableCell>
                    <TableCell className="text-right">
                      {formatINR(Number(inv.subtotalTaxable), false)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatINR(Number(inv.grandTotal))}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatIndianDateTime(inv.issuedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant="outline">
                        <a href={`/api/invoices/${inv.id}`} target="_blank" rel="noreferrer">
                          HTML Invoice
                        </a>
                      </Button>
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
