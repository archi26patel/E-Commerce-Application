import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminSellersService } from '@/modules/admin/admin-sellers.service';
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

export const dynamic = 'force-dynamic';

export default async function AdminSellersPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const sellers = await AdminSellersService.listSellers();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Seller Governance & KYC</h1>
        <p className="text-sm text-muted-foreground">
          Review vendor onboarding, verify KYC documents, and activate or suspend sellers
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{sellers.length} Registered Sellers</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Merchant</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>GSTIN / PAN</TableHead>
                <TableHead className="text-right">SKUs / Orders</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>KYC</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sellers.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <p className="font-semibold">{s.storeName}</p>
                    <p className="font-mono text-xs text-muted-foreground">{s.sellerCode}</p>
                  </TableCell>
                  <TableCell className="text-xs">
                    <p className="font-medium">{s.ownerName}</p>
                    <p className="text-muted-foreground">{s.ownerPhone}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    <p>{s.gstin ?? 'Pending GSTIN'}</p>
                    <p className="text-muted-foreground">{s.businessProfile?.panMasked ?? '—'}</p>
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    {s.counts.products} / {s.counts.fulfillmentOrders}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.status} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.kycStatus} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/admin/sellers/${s.id}/kyc`}>Review KYC</Link>
                      </Button>
                    </div>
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
