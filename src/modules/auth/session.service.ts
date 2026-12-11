import { cookies, headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { SESSION_COOKIE_NAME, type SystemRoleCode } from '@/constants';
import { generateOpaqueToken, hashTokenSha256 } from '@/lib/crypto/tokens';
import type { SessionUser } from '@/types';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

export async function extractRequestMeta(): Promise<RequestMeta> {
  try {
    const hdrs = await headers();
    const forwarded = hdrs.get('x-forwarded-for');
    const ipAddress = forwarded?.split(',')[0]?.trim() ?? hdrs.get('x-real-ip') ?? null;
    const userAgent = hdrs.get('user-agent') ?? null;
    return { ipAddress, userAgent };
  } catch {
    return { ipAddress: null, userAgent: null };
  }
}

export class SessionService {
  static async createSession(
    userId: string,
    activeRoleCode: SystemRoleCode,
    meta?: RequestMeta
  ): Promise<{ rawToken: string; expiresAt: Date }> {
    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashTokenSha256(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await prisma.session.create({
      data: {
        userId,
        tokenHash,
        activeRoleCode,
        ipAddress: meta?.ipAddress ?? null,
        userAgent: meta?.userAgent ?? null,
        expiresAt,
      },
    });

    return { rawToken, expiresAt };
  }

  static async setSessionCookie(rawToken: string, expiresAt: Date): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure:
        process.env.NODE_ENV === 'production' &&
        (Boolean(process.env.VERCEL) || Boolean(process.env.APP_URL?.startsWith('https://'))),
      expires: expiresAt,
    });
  }

  static async clearSessionCookie(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);
  }

  static async getSessionByRawToken(rawToken: string): Promise<SessionUser | null> {
    if (!rawToken) return null;
    const tokenHash = hashTokenSha256(rawToken);

    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            profile: true,
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: {
                      include: { permission: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!session) return null;
    if (session.revokedAt !== null) return null;
    if (session.expiresAt.getTime() <= Date.now()) return null;
    if (session.user.status === 'SUSPENDED') return null;

    const roles = session.user.userRoles.map((ur) => ur.role.code as SystemRoleCode);
    const permissionSet = new Set<string>();
    for (const ur of session.user.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permissionSet.add(rp.permission.code);
      }
    }

    const activeRole = roles.includes(session.activeRoleCode as SystemRoleCode)
      ? (session.activeRoleCode as SystemRoleCode)
      : (roles[0] ?? 'CUSTOMER');

    return {
      id: session.user.id,
      email: session.user.email,
      phone: session.user.phone,
      fullName: session.user.profile?.fullName ?? 'QUICKORA User',
      roles,
      permissions: Array.from(permissionSet),
      activeRole,
    };
  }

  static async getCurrentUser(): Promise<SessionUser | null> {
    try {
      const cookieStore = await cookies();
      const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      if (!rawToken) return null;
      return SessionService.getSessionByRawToken(rawToken);
    } catch {
      return null;
    }
  }

  static async revokeCurrentSession(): Promise<void> {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      const tokenHash = hashTokenSha256(rawToken);
      await prisma.session.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await SessionService.clearSessionCookie();
  }

  static async revokeAllUserSessions(userId: string): Promise<void> {
    await prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
