import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { CmsClient } from '@/components/admin/cms-client';

export const dynamic = 'force-dynamic';

export default async function AdminCmsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const banners = await AdminGovernanceService.listCmsBanners();
  return <CmsClient initialBanners={banners} />;
}
