import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { NotificationService } from '@/modules/notifications/notification.service';
import { NotificationsCenterClient } from '@/components/shared/notifications-center-client';

export const dynamic = 'force-dynamic';

export default async function CustomerNotificationsPage() {
  const actor = await requirePortalPageAccess(['CUSTOMER', 'SUPER_ADMIN', 'ADMIN'], '/auth/login');
  const data = await NotificationService.listForUser(actor.id);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Notifications &amp; Alert Preferences</h1>
          <p className="text-xs text-muted-foreground">
            Real-time updates for orders, deliveries, refunds, and support replies
          </p>
        </div>
        <Link href="/account" className="text-xs font-semibold text-primary hover:underline">
          Back to Account
        </Link>
      </div>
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
