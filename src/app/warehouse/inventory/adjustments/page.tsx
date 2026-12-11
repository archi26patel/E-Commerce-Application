import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { WarehouseInventoryActionsClient } from '@/components/warehouse/warehouse-inventory-actions-client';

export const dynamic = 'force-dynamic';

export default async function WarehouseAdjustmentsPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listWarehouseInventory(user.id);
  return (
    <WarehouseInventoryActionsClient
      mode="ADJUSTMENT"
      catalogOptions={data.catalogOptions}
      locations={data.locations}
    />
  );
}
