import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { CategoriesClient } from '@/components/admin/categories-client';

export const dynamic = 'force-dynamic';

export default async function AdminCategoriesPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const categories = await AdminCatalogService.listCategories();
  return <CategoriesClient initialCategories={categories} />;
}
