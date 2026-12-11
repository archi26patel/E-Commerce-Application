import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { NotificationService } from '@/modules/notifications/notification.service';
import { NotificationsCenterClient } from '@/components/shared/notifications-center-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function DeliveryNotificationsPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const [data, notifData] = await Promise.all([
    DeliveryService.getDashboardData(user.id),
    NotificationService.listForUser(user.id),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Partner Alerts &amp; Inbox</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dispatch Readiness</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p>
            KYC Status: <strong>{data.partner.kycStatus}</strong> · Active Assignments:{' '}
            <strong>{data.activeAssignments.length}</strong>
          </p>
          <Button asChild size="sm" variant="outline">
            <Link href="/delivery/assignments">Go to Active Assignments</Link>
          </Button>
        </CardContent>
      </Card>

      <NotificationsCenterClient
        userId={user.id}
        initialNotifications={notifData.notifications.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          body: n.body,
          linkUrl: n.linkUrl,
          isRead: n.isRead,
          createdAt: n.createdAt.toISOString(),
        }))}
        initialUnreadCount={notifData.unreadCount}
        initialPrefs={notifData.preferences}
      />
    </div>
  );
}
