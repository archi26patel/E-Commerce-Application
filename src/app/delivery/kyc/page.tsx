import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { DeliveryKycClient } from '@/components/delivery/delivery-kyc-client';

export const dynamic = 'force-dynamic';

export default async function DeliveryKycPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const partner = await DeliveryService.resolvePartner(user.id);
  return (
    <DeliveryKycClient
      kycStatus={partner.kycStatus}
      vehicleNumber={partner.vehicleNumber}
      licenseNumber={partner.licenseNumber}
      upiId={partner.upiId}
      documents={partner.documents}
    />
  );
}
