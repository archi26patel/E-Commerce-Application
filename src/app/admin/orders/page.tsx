import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminOperationsService } from '@/modules/admin/admin-operations.service';
import { AdminOrdersClient } from '@/components/admin/admin-orders-client';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const orders = await AdminOperationsService.listOrders();
  return <AdminOrdersClient initialOrders={orders} />;
}
