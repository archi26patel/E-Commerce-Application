import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminUsersService } from '@/modules/admin/admin-users.service';
import { CustomersClient } from '@/components/admin/customers-client';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const customers = await AdminUsersService.listCustomers();
  return <CustomersClient initialCustomers={customers} />;
}
