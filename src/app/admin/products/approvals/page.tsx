import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { AdminProductsClient } from '@/components/admin/admin-products-client';

export const dynamic = 'force-dynamic';

export default async function AdminProductApprovalsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const products = await AdminCatalogService.listProducts();
  return <AdminProductsClient initialProducts={products} defaultFilter="PENDING_APPROVAL" />;
}
