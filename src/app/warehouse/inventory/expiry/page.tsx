import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { WarehouseExpiryClient } from '@/components/warehouse/warehouse-expiry-client';

export const dynamic = 'force-dynamic';

export default async function WarehouseExpiryPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listBatches(user.id);
  return <WarehouseExpiryClient initialBatches={data.batches} />;
}
