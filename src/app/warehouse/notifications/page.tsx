import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { WarehouseService } from '@/modules/warehouses/warehouse.service';
import { NotificationService } from '@/modules/notifications/notification.service';
import { NotificationsCenterClient } from '@/components/shared/notifications-center-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function WarehouseNotificationsPage() {
  const user = await requirePortalPageAccess(
    ['WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'SUPER_ADMIN', 'ADMIN'],
    '/warehouse/login'
  );
  const [dash, notifData] = await Promise.all([
    WarehouseService.getDashboardData(user.id),
    NotificationService.listForUser(user.id),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Dark Store Operational Alerts</h1>
        <p className="text-sm text-muted-foreground">{dash.warehouse.name}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Live Action Items</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <span>{dash.kpis.incomingCount} incoming orders pending picking</span>
            <Button asChild size="sm" variant="outline">
              <Link href="/warehouse/orders/incoming">Open Queue</Link>
            </Button>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <span>{dash.kpis.lowStockCount} SKUs below reorder threshold</span>
            <Button asChild size="sm" variant="outline">
              <Link href="/warehouse/inventory/alerts">View Alerts</Link>
            </Button>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <span>
              {dash.kpis.expiredCount} expired &amp; {dash.kpis.expiringSoonCount} soon-expiring batches
            </span>
            <Button asChild size="sm" variant="outline">
              <Link href="/warehouse/inventory/expiry">Review Batches</Link>
            </Button>
          </div>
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
