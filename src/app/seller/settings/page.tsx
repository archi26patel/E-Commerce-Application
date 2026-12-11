import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function SellerSettingsPage() {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Seller Account Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Signed in as: {user.fullName}</p>
          <p>Phone: {user.phone}</p>
          <p>Email: {user.email ?? '-'}</p>
        </CardContent>
      </Card>
    </div>
  );
}
