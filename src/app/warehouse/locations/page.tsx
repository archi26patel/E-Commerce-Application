import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { WarehouseLocationsClient } from '@/components/warehouse/warehouse-locations-client';

export const dynamic = 'force-dynamic';

export default async function WarehouseLocationsPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listLocations(user.id);
  return (
    <WarehouseLocationsClient
      warehouseName={data.warehouse.name}
      warehouseCode={data.warehouse.code}
      initialLocations={data.locations}
    />
  );
}
