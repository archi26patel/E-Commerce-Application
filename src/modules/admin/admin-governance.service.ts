import { prisma } from '@/lib/prisma';
import { ConflictError, NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';

export interface SystemConfigData {
  deliveryFeeFlat: number;
  freeDeliveryThreshold: number;
  handlingFee: number;
  codMaxOrderAmount: number;
  otpExpiryMinutes: number;
  maintenanceMode: boolean;
}

const DEFAULT_SYSTEM_CONFIG: SystemConfigData = {
  deliveryFeeFlat: 25,
  freeDeliveryThreshold: 299,
  handlingFee: 5,
  codMaxOrderAmount: 3000,
  otpExpiryMinutes: 10,
  maintenanceMode: false,
};

export interface NotificationTemplateConfig {
  key: string;
  channel: 'SMS' | 'EMAIL' | 'PUSH' | 'IN_APP';
  subject: string;
  body: string;
  enabled: boolean;
}

const DEFAULT_NOTIFICATION_TEMPLATES: NotificationTemplateConfig[] = [
  {
    key: 'ORDER_PLACED',
    channel: 'SMS',
    subject: 'Order Confirmed {{orderNumber}}',
    body: 'Your QUICKORA order {{orderNumber}} worth INR {{total}} has been placed.',
    enabled: true,
  },
  {
    key: 'DELIVERY_OTP',
    channel: 'SMS',
    subject: 'Delivery Verification OTP',
    body: 'Share delivery PIN {{otp}} with your QUICKORA delivery partner to complete handover.',
    enabled: true,
  },
  {
    key: 'SELLER_KYC_APPROVED',
    channel: 'EMAIL',
    subject: 'QUICKORA Seller KYC Approved',
    body: 'Congratulations! Your seller store {{storeName}} is now ACTIVE on QUICKORA.',
    enabled: true,
  },
];

export class AdminGovernanceService {
  static async createRole(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: { code: string; name: string; description?: string; permissionCodes: string[] }
  ) {
    const existing = await prisma.role.findUnique({ where: { code: input.code } });
    if (existing) {
      throw new ConflictError(`Role code "${input.code}" already exists`);
    }

    const validPerms = await prisma.permission.findMany({
      where: { code: { in: input.permissionCodes } },
    });

    const created = await prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          code: input.code,
          name: input.name,
          description: input.description ?? null,
          isSystem: false,
        },
      });
      if (validPerms.length > 0) {
        await tx.rolePermission.createMany({
          data: validPerms.map((p) => ({ roleId: role.id, permissionId: p.id })),
        });
      }
      return role;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'RBAC_CUSTOM_ROLE_CREATED',
      resourceType: 'role',
      resourceId: created.id,
      afterState: { code: created.code, permissions: validPerms.map((p) => p.code) },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return created;
  }

  static async listAuditLogs(filters?: { resourceType?: string; action?: string; limit?: number }) {
    const logs = await prisma.auditLog.findMany({
      where: {
        ...(filters?.resourceType ? { resourceType: filters.resourceType } : {}),
        ...(filters?.action
          ? { action: { contains: filters.action, mode: 'insensitive' } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: filters?.limit ?? 100,
      include: {
        actor: {
          select: {
            id: true,
            email: true,
            phone: true,
            profile: { select: { fullName: true } },
          },
        },
      },
    });

    return logs.map((l) => ({
      id: l.id,
      action: l.action,
      resourceType: l.resourceType,
      resourceId: l.resourceId,
      actorRole: l.actorRole,
      actorName: l.actor?.profile?.fullName ?? l.actor?.email ?? l.actorRole ?? 'SYSTEM',
      beforeState: l.beforeState,
      afterState: l.afterState,
      ipAddress: l.ipAddress,
      createdAt: l.createdAt.toISOString(),
    }));
  }

  static async getSystemSettings(): Promise<SystemConfigData> {
    const rows = await prisma.systemSetting.findMany({
      where: { category: { in: ['DELIVERY', 'PAYMENT', 'AUTH', 'GENERAL'] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));

    return {
      deliveryFeeFlat: Number(
        map.get('delivery.fee_flat') ?? DEFAULT_SYSTEM_CONFIG.deliveryFeeFlat
      ),
      freeDeliveryThreshold: Number(
        map.get('delivery.free_threshold') ?? DEFAULT_SYSTEM_CONFIG.freeDeliveryThreshold
      ),
      handlingFee: Number(
        map.get('platform.handling_fee') ?? DEFAULT_SYSTEM_CONFIG.handlingFee
      ),
      codMaxOrderAmount: Number(
        map.get('payment.cod_max_amount') ?? DEFAULT_SYSTEM_CONFIG.codMaxOrderAmount
      ),
      otpExpiryMinutes: Number(
        map.get('auth.otp_expiry_minutes') ?? DEFAULT_SYSTEM_CONFIG.otpExpiryMinutes
      ),
      maintenanceMode: Boolean(
        map.get('platform.maintenance_mode') ?? DEFAULT_SYSTEM_CONFIG.maintenanceMode
      ),
    };
  }

  static async updateSystemSettings(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: SystemConfigData
  ) {
    const before = await this.getSystemSettings();
    const pairs: Array<{
      key: string;
      category: string;
      value: number | boolean;
      description: string;
    }> = [
      {
        key: 'delivery.fee_flat',
        category: 'DELIVERY',
        value: input.deliveryFeeFlat,
        description: 'Base delivery charge in INR',
      },
      {
        key: 'delivery.free_threshold',
        category: 'DELIVERY',
        value: input.freeDeliveryThreshold,
        description: 'Cart value threshold for free delivery',
      },
      {
        key: 'platform.handling_fee',
        category: 'GENERAL',
        value: input.handlingFee,
        description: 'Order handling fee in INR',
      },
      {
        key: 'payment.cod_max_amount',
        category: 'PAYMENT',
        value: input.codMaxOrderAmount,
        description: 'Maximum Cash on Delivery order limit',
      },
      {
        key: 'auth.otp_expiry_minutes',
        category: 'AUTH',
        value: input.otpExpiryMinutes,
        description: 'OTP validity duration in minutes',
      },
      {
        key: 'platform.maintenance_mode',
        category: 'GENERAL',
        value: input.maintenanceMode,
        description: 'Global storefront maintenance switch',
      },
    ];

    await prisma.$transaction(
      pairs.map((p) =>
        prisma.systemSetting.upsert({
          where: { key: p.key },
          update: {
            value: p.value,
            category: p.category,
            description: p.description,
            updatedBy: actor.id,
          },
          create: {
            key: p.key,
            value: p.value,
            category: p.category,
            description: p.description,
            updatedBy: actor.id,
          },
        })
      )
    );

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'SYSTEM_SETTINGS_UPDATED',
      resourceType: 'system_setting',
      beforeState: { ...before },
      afterState: { ...input },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return input;
  }

  static async listCmsBanners() {
    return prisma.promotionalCampaign.findMany({
      orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  static async createCmsBanner(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: {
      title: string;
      subtitle?: string | null;
      badgeText?: string | null;
      bannerImageUrl?: string | null;
      targetUrl: string;
      placement: string;
      sortOrder: number;
      isActive: boolean;
    }
  ) {
    const created = await prisma.promotionalCampaign.create({
      data: {
        title: input.title,
        subtitle: input.subtitle || null,
        badgeText: input.badgeText || null,
        bannerImageUrl: input.bannerImageUrl || null,
        targetUrl: input.targetUrl,
        placement: input.placement,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      },
    });
    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'CMS_BANNER_CREATED',
      resourceType: 'promotional_campaign',
      resourceId: created.id,
      afterState: { title: created.title, placement: created.placement },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });
    return created;
  }

  static async updateCmsBanner(
    bannerId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: Partial<{
      title: string;
      subtitle: string | null;
      badgeText: string | null;
      bannerImageUrl: string | null;
      targetUrl: string;
      placement: string;
      sortOrder: number;
      isActive: boolean;
    }>
  ) {
    const existing = await prisma.promotionalCampaign.findUnique({ where: { id: bannerId } });
    if (!existing) {
      throw new NotFoundError('Promotional banner not found');
    }
    const updated = await prisma.promotionalCampaign.update({
      where: { id: bannerId },
      data: input,
    });
    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'CMS_BANNER_UPDATED',
      resourceType: 'promotional_campaign',
      resourceId: bannerId,
      beforeState: { isActive: existing.isActive, title: existing.title },
      afterState: { isActive: updated.isActive, title: updated.title },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });
    return updated;
  }

  static async deleteCmsBanner(
    bannerId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null }
  ) {
    const existing = await prisma.promotionalCampaign.findUnique({ where: { id: bannerId } });
    if (!existing) {
      throw new NotFoundError('Promotional banner not found');
    }
    await prisma.promotionalCampaign.delete({ where: { id: bannerId } });
    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'CMS_BANNER_DELETED',
      resourceType: 'promotional_campaign',
      resourceId: bannerId,
      beforeState: { title: existing.title },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });
    return { deleted: true };
  }

  static async getNotificationTemplates(): Promise<NotificationTemplateConfig[]> {
    const row = await prisma.systemSetting.findUnique({
      where: { key: 'notifications.templates' },
    });
    if (!row || !Array.isArray(row.value)) {
      return DEFAULT_NOTIFICATION_TEMPLATES;
    }
    return row.value as unknown as NotificationTemplateConfig[];
  }

  static async saveNotificationTemplates(
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    templates: NotificationTemplateConfig[]
  ) {
    await prisma.systemSetting.upsert({
      where: { key: 'notifications.templates' },
      update: {
        value: JSON.parse(JSON.stringify(templates)),
        category: 'NOTIFICATIONS',
        description: 'Notification channel templates',
        updatedBy: actor.id,
      },
      create: {
        key: 'notifications.templates',
        value: JSON.parse(JSON.stringify(templates)),
        category: 'NOTIFICATIONS',
        description: 'Notification channel templates',
        updatedBy: actor.id,
      },
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'NOTIFICATION_TEMPLATES_UPDATED',
      resourceType: 'system_setting',
      afterState: { templateCount: templates.length },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return templates;
  }
}
