import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminSellersService } from '@/modules/admin/admin-sellers.service';
import { SellerKycClient } from '@/components/admin/seller-kyc-client';

export const dynamic = 'force-dynamic';

export default async function AdminSellerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const { id } = await params;
  const seller = await AdminSellersService.getSellerDetail(id);
  return <SellerKycClient seller={seller} />;
}
