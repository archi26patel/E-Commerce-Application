import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SellerService } from '@/modules/sellers/seller.service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function SellerKycStatusPage() {
  const user = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const profile = await SellerService.getMyProfile(user.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold">KYC Review Status</h1>
          <p className="text-sm text-muted-foreground">{profile.storeName}</p>
        </div>
        <StatusBadge status={profile.kycStatus} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Submitted Verification Documents</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {profile.kycDocuments.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No KYC documents submitted yet.</p>
          ) : (
            profile.kycDocuments.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold">{doc.docType.replaceAll('_', ' ')}</p>
                  <p className="text-xs text-muted-foreground">{doc.fileName}</p>
                  {doc.rejectionReason && (
                    <p className="text-xs text-destructive">{doc.rejectionReason}</p>
                  )}
                </div>
                <StatusBadge status={doc.status} />
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Button asChild>
        <Link href="/seller/kyc">Upload / Update Documents</Link>
      </Button>
    </div>
  );
}
