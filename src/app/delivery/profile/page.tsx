import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { DeliveryProfileClient } from '@/components/delivery/delivery-profile-client';

export const dynamic = 'force-dynamic';

export default async function DeliveryProfilePage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const partner = await DeliveryService.resolvePartner(user.id);
  return (
    <DeliveryProfileClient
      partnerCode={partner.partnerCode}
      fullName={partner.user.profile?.fullName ?? 'Delivery Partner'}
      phone={partner.user.phone}
      vehicleType={partner.vehicleType}
      vehicleNumber={partner.vehicleNumber}
      upiId={partner.upiId}
    />
  );
}
