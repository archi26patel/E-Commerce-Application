import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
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

export default async function AdminWarehouseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const { id } = await params;
  const wh = await AdminOperationsService.getWarehouseDetail(id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-1 px-0">
            <Link href="/admin/warehouses">
              <ArrowLeft className="mr-1 h-4 w-4" /> All Dark Stores
            </Link>
          </Button>
          <h1 className="font-display text-2xl font-extrabold">{wh.name}</h1>
          <p className="text-sm text-muted-foreground">
            {wh.code} · {wh.addressLine}, {wh.city} {wh.pincode} · Radius {wh.serviceableRadiusKm} km
          </p>
        </div>
        <StatusBadge status={wh.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Linked Sellers ({wh.sellers.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {wh.sellers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sellers linked yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {wh.sellers.map((sw) => (
                  <li key={sw.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                    <div>
                      <p className="font-semibold">{sw.seller.storeName}</p>
                      <p className="font-mono text-xs text-muted-foreground">{sw.seller.sellerCode}</p>
                    </div>
                    <StatusBadge status={sw.seller.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Hub Fulfillments</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {wh.fulfillmentOrders.length === 0 ? (
              <p className="text-sm text-muted-foreground">No fulfillments yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Consignment #</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {wh.fulfillmentOrders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {o.childOrderNumber}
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hub Inventory ({wh.inventories.length} SKUs)</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Seller</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {wh.inventories.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono text-xs">{inv.variant.sku}</TableCell>
                  <TableCell>{inv.variant.product.name}</TableCell>
                  <TableCell className="text-xs">{inv.seller.storeName}</TableCell>
                  <TableCell className="text-right font-semibold">{inv.availableQuantity}</TableCell>
                  <TableCell className="text-right">{inv.reservedQuantity}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
