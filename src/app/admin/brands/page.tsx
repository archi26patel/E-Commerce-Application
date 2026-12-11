import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminCatalogService } from '@/modules/admin/admin-catalog.service';
import { BrandsClient } from '@/components/admin/brands-client';

export const dynamic = 'force-dynamic';

export default async function AdminBrandsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const brands = await AdminCatalogService.listBrands();
  return <BrandsClient initialBrands={brands} />;
}
