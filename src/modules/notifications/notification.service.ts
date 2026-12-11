import { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { NotFoundError } from '@/lib/errors';
import { RealtimeBus } from '@/lib/realtime/bus';

export class NotificationService {
  static async notifyUser(input: {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    linkUrl?: string;
    metadata?: Record<string, unknown>;
  }) {
    const pref = await prisma.notificationPreference.findUnique({
      where: { userId: input.userId },
    });

    if (pref && !pref.inAppEnabled) {
      return null;
    }

    const notification = await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        linkUrl: input.linkUrl ?? null,
        metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });

    RealtimeBus.publish(`user:${input.userId}`, 'NOTIFICATION_RECEIVED', {
      notificationId: notification.id,
      type: notification.type,
      title: notification.title,
      linkUrl: notification.linkUrl,
    });

    return notification;
  }

  static async listForUser(userId: string, limit = 50) {
    const [notifications, unreadCount, pref] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.notificationPreference.upsert({
        where: { userId },
        update: {},
        create: { userId },
      }),
    ]);

    return { notifications, unreadCount, preferences: pref };
  }

  static async markRead(userId: string, notificationId?: string) {
    if (!notificationId || notificationId === 'all') {
      const updated = await prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
      return { updatedCount: updated.count };
    }

    const target = await prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!target || target.userId !== userId) {
      throw new NotFoundError('Notification not found');
    }

    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true, readAt: new Date() },
    });
    return { updatedCount: 1, notification: updated };
  }

  static async updatePreferences(
    userId: string,
    input: {
      inAppEnabled?: boolean;
      emailEnabled?: boolean;
      smsEnabled?: boolean;
      orderUpdates?: boolean;
      promoOffers?: boolean;
      supportUpdates?: boolean;
    }
  ) {
    return prisma.notificationPreference.upsert({
      where: { userId },
      update: input,
      create: {
        userId,
        ...input,
      },
    });
  }
}
