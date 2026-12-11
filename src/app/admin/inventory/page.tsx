import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { AdminInventoryClient } from '@/components/admin/admin-inventory-client';

export const dynamic = 'force-dynamic';

export default async function AdminInventoryPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const rows = await AdminOperationsService.listInventory();
  return <AdminInventoryClient initialRows={rows} />;
}
