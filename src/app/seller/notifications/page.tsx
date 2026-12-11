import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { NotificationService } from '@/modules/notifications/notification.service';
import { NotificationsCenterClient } from '@/components/shared/notifications-center-client';

export const dynamic = 'force-dynamic';

export default async function SellerNotificationsPage() {
  const actor = await requirePortalPageAccess(['SELLER'], '/seller/login');
  const data = await NotificationService.listForUser(actor.id);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Seller Notifications &amp; Payout Alerts</h1>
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
