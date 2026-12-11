import { Suspense } from 'react';
import { PortalLoginForm } from '@/components/forms/portal-login-form';

export default function DeliveryLoginPage() {
  return (
    <Suspense fallback={null}>
      <PortalLoginForm
        title="Delivery Partner Sign In"
        subtitle="Go online to accept nearby dark store deliveries."
        portalLabel="Delivery Partner"
        portalRoles={['DELIVERY_PARTNER']}
        defaultRedirect="/delivery/dashboard"
        registerHref="/delivery/register"
        allowOtpLogin
      />
    </Suspense>
  );
}
