import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { SettingsClient } from '@/components/admin/settings-client';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const settings = await AdminGovernanceService.getSystemSettings();
  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <Button asChild size="sm" variant="outline">
          <Link href="/admin/gst">GST & Invoice Settings</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/admin/cms">Website Banners CMS</Link>
        </Button>
      </div>
      <SettingsClient initialSettings={settings} />
    </div>
  );
}
