import { Suspense } from 'react';
import { PortalLoginForm } from '@/components/forms/portal-login-form';

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={null}>
      <PortalLoginForm
        title="Welcome back"
        subtitle="Sign in to order fresh groceries & essentials in minutes."
        defaultRedirect="/"
        registerHref="/auth/register"
        allowOtpLogin
      />
    </Suspense>
  );
}
