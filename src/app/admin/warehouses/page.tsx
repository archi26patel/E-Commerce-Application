import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { WarehousesClient } from '@/components/admin/warehouses-client';

export const dynamic = 'force-dynamic';

export default async function AdminWarehousesPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const warehouses = await AdminOperationsService.listWarehouses();
  return <WarehousesClient initialWarehouses={warehouses} />;
}
