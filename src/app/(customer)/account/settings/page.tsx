import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function AccountSettingsPage() {
  const user = await requirePortalPageAccess(['CUSTOMER', 'SUPER_ADMIN', 'ADMIN'], '/auth/login');

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Account &amp; Security Settings</CardTitle>
          <CardDescription>
            Signed in as {user.phone} ({user.activeRole})
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Resetting your password automatically revokes all active browser sessions across
            devices.
          </p>
          <div className="flex gap-3">
            <Button asChild variant="outline">
              <Link href="/auth/forgot-password">Change / Reset Password</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/account/profile">Edit Profile</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
