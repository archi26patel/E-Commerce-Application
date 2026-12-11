import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SellerProfileEditor } from '@/components/seller/seller-profile-editor';

export const dynamic = 'force-dynamic';

export default async function SellerOnboardingPage() {
  await requirePortalPageAccess(['SELLER'], '/seller/login');
  return <SellerProfileEditor isOnboarding />;
}
