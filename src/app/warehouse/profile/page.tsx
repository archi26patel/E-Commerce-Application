import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function WarehouseProfilePage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const ctx = await WarehouseService.resolveStaffContext(user.id);
  const wh = ctx.warehouse;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">{wh.name}</h1>
          <p className="font-mono text-xs text-muted-foreground">{wh.code}</p>
        </div>
        <StatusBadge status={wh.status} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dark Store Configuration</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <p><strong>Address:</strong> {wh.addressLine}</p>
          <p><strong>City / Pincode:</strong> {wh.city}, {wh.state} — {wh.pincode}</p>
          <p><strong>Geo-Coordinates:</strong> {Number(wh.latitude)}, {Number(wh.longitude)}</p>
          <p><strong>Serviceable Radius:</strong> {Number(wh.serviceableRadiusKm)} km</p>
          <p><strong>Operating Hours:</strong> {wh.operatingOpenTime} — {wh.operatingCloseTime}</p>
          <p><strong>Your Assigned Role:</strong> {ctx.staffRole}</p>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button asChild variant="outline">
          <Link href="/warehouse/locations">Manage Storage Bins</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/warehouse/staff">Manage Staff Roster</Link>
        </Button>
      </div>
    </div>
  );
}
