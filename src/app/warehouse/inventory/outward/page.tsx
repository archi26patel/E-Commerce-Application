import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { WarehouseInventoryActionsClient } from '@/components/warehouse/warehouse-inventory-actions-client';

export const dynamic = 'force-dynamic';

export default async function WarehouseOutwardPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listWarehouseInventory(user.id);
  return (
    <WarehouseInventoryActionsClient
      mode="OUTWARD"
      catalogOptions={data.catalogOptions}
      locations={data.locations}
    />
  );
}
