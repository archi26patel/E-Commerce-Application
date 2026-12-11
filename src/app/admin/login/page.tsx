import { Suspense } from 'react';
import { PortalLoginForm } from '@/components/forms/portal-login-form';

export default function AdminLoginPage() {
  return (
    <Suspense fallback={null}>
      <PortalLoginForm
        title="Super Admin Console"
        subtitle="Platform governance, KYC reviews, financial settlements & RBAC."
        portalLabel="Super Admin"
        portalRoles={['SUPER_ADMIN', 'ADMIN']}
        defaultRedirect="/admin/dashboard"
        allowOtpLogin={false}
      />
    </Suspense>
  );
}
