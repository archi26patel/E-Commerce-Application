import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { NotificationService } from '@/modules/notifications/notification.service';
import { NotificationsCenterClient } from '@/components/shared/notifications-center-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function SupportSettingsPage() {
  const actor = await requirePortalPageAccess(
    ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
    '/support/login'
  );
  const data = await NotificationService.listForUser(actor.id);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Support Profile &amp; Preferences</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Agent Session Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p>
            <strong>Name:</strong> {actor.fullName}
          </p>
          <p>
            <strong>Active Role:</strong> {actor.activeRole}
          </p>
          <p className="text-xs text-muted-foreground">
            {actor.email} · {actor.phone}
          </p>
        </CardContent>
      </Card>
      <NotificationsCenterClient
        userId={actor.id}
        initialNotifications={data.notifications.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          body: n.body,
          linkUrl: n.linkUrl,
          isRead: n.isRead,
          createdAt: n.createdAt.toISOString(),
        }))}
        initialUnreadCount={data.unreadCount}
        initialPrefs={data.preferences}
      />
    </div>
  );
}
