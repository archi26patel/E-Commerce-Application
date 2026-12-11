import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { WarehouseStaffClient } from '@/components/warehouse/warehouse-staff-client';

export const dynamic = 'force-dynamic';

export default async function WarehouseStaffPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const data = await WarehouseService.listStaff(user.id);
  return (
    <WarehouseStaffClient
      warehouseName={data.warehouse.name}
      initialStaff={data.staff}
      availableUsers={data.availableUsers}
    />
  );
}
