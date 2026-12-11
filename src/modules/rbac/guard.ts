import { redirect } from 'next/navigation';
import type { SystemRoleCode } from '@/constants';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { SessionService } from '@/modules/auth/session.service';
import type { SessionUser } from '@/types';

export async function requireAuth(): Promise<SessionUser> {
  const user = await SessionService.getCurrentUser();
  if (!user) {
    throw new UnauthorizedError('Authentication required');
  }
  return user;
}

export async function requirePermission(permissionCode: string): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.roles.includes('SUPER_ADMIN')) {
    return user;
  }
  if (!user.permissions.includes(permissionCode)) {
    throw new ForbiddenError(`Missing required permission: ${permissionCode}`);
  }
  return user;
}

export async function requireRole(allowedRoles: SystemRoleCode[]): Promise<SessionUser> {
  const user = await requireAuth();
  const hasRole = allowedRoles.some((role) => user.roles.includes(role));
  if (!hasRole) {
    throw new ForbiddenError('Your account role is not authorized for this resource');
  }
  return user;
}

export function assertOwnership(ownerUserId: string, actor: SessionUser): void {
  if (actor.roles.includes('SUPER_ADMIN') || actor.roles.includes('ADMIN')) {
    return;
  }
  if (ownerUserId !== actor.id) {
    throw new ForbiddenError('You do not have access to this record');
  }
}

export async function requirePortalPageAccess(
  allowedRoles: SystemRoleCode[],
  loginPath: string
): Promise<SessionUser> {
  const user = await SessionService.getCurrentUser();
  if (!user) {
    redirect(loginPath);
  }
  const hasRole = allowedRoles.some((role) => user.roles.includes(role));
  if (!hasRole) {
    redirect('/unauthorized');
  }
  return user;
}
