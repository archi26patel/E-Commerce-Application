import { Suspense } from 'react';
import { PortalLoginForm } from '@/components/forms/portal-login-form';

export default function WarehouseLoginPage() {
  return (
    <Suspense fallback={null}>
      <PortalLoginForm
        title="Dark Store Operations"
        subtitle="Manage stock inward, picking, packing, and rider dispatch."
        portalLabel="Dark Store Ops"
        portalRoles={['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF']}
        defaultRedirect="/warehouse/dashboard"
        allowOtpLogin={false}
      />
    </Suspense>
  );
}
