import { prisma } from '@/lib/prisma';
import { NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';
import type { UserStatus } from '@prisma/client';

export class AdminUsersService {
  static async listCustomers(filters?: { query?: string; status?: string }) {
    const customers = await prisma.user.findMany({
      where: {
        userRoles: {
          some: {
            role: { code: 'CUSTOMER' },
          },
        },
        ...(filters?.status ? { status: filters.status as UserStatus } : {}),
        ...(filters?.query
          ? {
              OR: [
                { email: { contains: filters.query, mode: 'insensitive' } },
                { phone: { contains: filters.query } },
                { profile: { fullName: { contains: filters.query, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        phone: true,
        status: true,
        isPhoneVerified: true,
        isEmailVerified: true,
        createdAt: true,
        profile: {
          select: { fullName: true, avatarUrl: true },
        },
        _count: {
          select: { orders: true, addresses: true, reviews: true },
        },
        orders: {
          where: { status: { notIn: ['CANCELLED', 'PAYMENT_FAILED'] } },
          select: { totalAmount: true },
        },
      },
    });

    return customers.map((c) => ({
      id: c.id,
      email: c.email,
      phone: c.phone,
      status: c.status,
      isPhoneVerified: c.isPhoneVerified,
      isEmailVerified: c.isEmailVerified,
      fullName: c.profile?.fullName ?? 'Quickora Customer',
      createdAt: c.createdAt.toISOString(),
      orderCount: c._count.orders,
      addressCount: c._count.addresses,
      reviewCount: c._count.reviews,
      totalSpend: c.orders.reduce((sum, o) => sum + Number(o.totalAmount), 0),
    }));
  }

  static async getCustomerDetail(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        status: true,
        isPhoneVerified: true,
        isEmailVerified: true,
        createdAt: true,
        profile: true,
        addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            paymentMethod: true,
            paymentStatus: true,
            totalAmount: true,
            createdAt: true,
          },
        },
        userRoles: { include: { role: true } },
      },
    });

    if (!user) {
      throw new NotFoundError('Customer account not found');
    }

    return {
      ...user,
      createdAt: user.createdAt.toISOString(),
      orders: user.orders.map((o) => ({
        ...o,
        totalAmount: Number(o.totalAmount),
        createdAt: o.createdAt.toISOString(),
      })),
      addresses: user.addresses.map((a) => ({
        ...a,
        latitude: Number(a.latitude),
        longitude: Number(a.longitude),
      })),
      roles: user.userRoles.map((ur) => ur.role.code),
    };
  }

  static async updateCustomerStatus(
    userId: string,
    actor: { id: string; role: string; ipAddress?: string | null; userAgent?: string | null },
    input: { status: 'ACTIVE' | 'SUSPENDED'; reason: string }
  ) {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, phone: true },
    });
    if (!existing) {
      throw new NotFoundError('Customer account not found');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: userId },
        data: { status: input.status },
        select: { id: true, status: true },
      });

      if (input.status === 'SUSPENDED') {
        await tx.session.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return next;
    });

    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.role,
      action:
        input.status === 'SUSPENDED' ? 'CUSTOMER_ACCOUNT_SUSPENDED' : 'CUSTOMER_ACCOUNT_ACTIVATED',
      resourceType: 'user',
      resourceId: userId,
      beforeState: { status: existing.status },
      afterState: { status: updated.status, reason: input.reason },
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    });

    return updated;
  }
}
