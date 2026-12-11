import { Suspense } from 'react';
import { PortalLoginForm } from '@/components/forms/portal-login-form';

export default function SellerLoginPage() {
  return (
    <Suspense fallback={null}>
      <PortalLoginForm
        title="Seller Center Sign In"
        subtitle="Manage catalog, warehouse stock, orders, and payouts."
        portalLabel="Seller Portal"
        portalRoles={['SELLER']}
        defaultRedirect="/seller/dashboard"
        registerHref="/seller/register"
        allowOtpLogin={false}
      />
    </Suspense>
  );
}
