import { Suspense } from 'react';
import { PortalLoginForm } from '@/components/forms/portal-login-form';

export default function SupportLoginPage() {
  return (
    <Suspense fallback={null}>
      <PortalLoginForm
        title="Customer Support Desk"
        subtitle="Resolve tickets, inspect orders, and assist customers."
        portalLabel="Customer Support"
        portalRoles={['CUSTOMER_SUPPORT']}
        defaultRedirect="/support/dashboard"
        allowOtpLogin={false}
      />
    </Suspense>
  );
}
