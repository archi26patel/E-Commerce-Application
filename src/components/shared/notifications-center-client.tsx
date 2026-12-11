'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/shared/toast';
import { apiRequest } from '@/lib/api-client';
import { useRealtimeChannel } from '@/hooks/use-realtime';
import { formatIndianDateTime } from '@/utils/format';

export interface NotificationItemDTO {
  id: string;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPrefsDTO {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  orderUpdates: boolean;
  promoOffers: boolean;
  supportUpdates: boolean;
}

export function NotificationsCenterClient({
  userId,
  initialNotifications,
  initialUnreadCount,
  initialPrefs,
}: {
  userId: string;
  initialNotifications: NotificationItemDTO[];
  initialUnreadCount: number;
  initialPrefs: NotificationPrefsDTO;
}) {
  const [items, setItems] = useState<NotificationItemDTO[]>(initialNotifications);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [prefs, setPrefs] = useState<NotificationPrefsDTO>(initialPrefs);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<{
        notifications: NotificationItemDTO[];
        unreadCount: number;
        preferences: NotificationPrefsDTO;
      }>('/api/notifications');
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
      setPrefs(data.preferences);
    } catch {
      // Transient refresh error ignored cleanly
    }
  }, []);

  const { status: liveStatus } = useRealtimeChannel(`user:${userId}`, {
    onEvent: (ev) => {
      if (ev.type === 'NOTIFICATION_RECEIVED') {
        void reload();
      }
    },
  });

  async function markRead(notificationId?: string) {
    setBusy(true);
    try {
      await apiRequest('/api/notifications', {
        method: 'PATCH',
        body: JSON.stringify({ notificationId: notificationId ?? 'all' }),
      });
      await reload();
      toast.success(notificationId ? 'Marked as read' : 'All notifications marked as read');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  async function togglePref(key: keyof NotificationPrefsDTO) {
    const nextVal = !prefs[key];
    setPrefs((prev) => ({ ...prev, [key]: nextVal }));
    try {
      const res = await apiRequest<{ preferences: NotificationPrefsDTO }>(
        '/api/notifications/preferences',
        {
          method: 'PUT',
          body: JSON.stringify({ [key]: nextVal }),
        }
      );
      setPrefs(res.preferences);
      toast.success('Notification preference saved');
    } catch (err) {
      setPrefs((prev) => ({ ...prev, [key]: !nextVal }));
      toast.error(err instanceof Error ? err.message : 'Failed to save preference');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">
              Inbox ({unreadCount} unread)
            </CardTitle>
            <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px]">
              <Radio
                className={`h-3 w-3 ${
                  liveStatus === 'connected' ? 'text-emerald-500' : 'text-amber-500'
                }`}
              />
              {liveStatus === 'connected' ? 'Live' : 'Connecting'}
            </span>
          </div>
          {unreadCount > 0 && (
            <Button size="sm" variant="outline" onClick={() => markRead()} disabled={busy}>
              <CheckCheck className="mr-1.5 h-4 w-4" /> Mark All Read
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              You have no notifications yet.
            </p>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-3.5 text-sm ${
                  n.isRead ? 'border-border bg-card opacity-80' : 'border-primary/40 bg-primary/5'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold">
                      {n.type}
                    </span>
                    <p className="mt-1 font-bold">{n.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {formatIndianDateTime(n.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {n.linkUrl && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={n.linkUrl}>Open</Link>
                      </Button>
                    )}
                    {!n.isRead && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => markRead(n.id)}
                        disabled={busy}
                      >
                        Read
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Channel Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {(
            [
              ['inAppEnabled', 'In-App Live Alerts'],
              ['emailEnabled', 'Email Notifications'],
              ['smsEnabled', 'SMS / OTP Updates'],
              ['orderUpdates', 'Order & Rider Status'],
              ['supportUpdates', 'Support Ticket Replies'],
              ['promoOffers', 'Offers & Flash Deals'],
            ] as Array<[keyof NotificationPrefsDTO, string]>
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-border px-3 py-2.5"
            >
              <span className="text-xs font-medium">{label}</span>
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={() => togglePref(key)}
                className="h-4 w-4 accent-primary"
              />
            </label>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
