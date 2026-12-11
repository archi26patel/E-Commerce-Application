import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { created, handleApiError, ok, parseJsonBody } from '@/lib/api-response';
import { BusinessRuleError, NotFoundError } from '@/lib/errors';
import { AuditService } from '@/modules/audit/audit.service';
import { extractRequestMeta } from '@/modules/auth/session.service';
import { requirePermission } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { adminCreateRoleSchema } from '@/schemas/admin';

const updateRolePermissionsSchema = z.object({
  roleId: z.string().uuid(),
  permissionCodes: z.array(z.string().min(1)),
});

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requirePermission('role.manage');
    const [roles, permissions] = await Promise.all([
      prisma.role.findMany({
        orderBy: { code: 'asc' },
        include: {
          rolePermissions: {
            include: { permission: true },
          },
          _count: { select: { userRoles: true } },
        },
      }),
      prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] }),
    ]);

    return ok({
      roles: roles.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        userCount: r._count.userRoles,
        permissions: r.rolePermissions.map((rp) => rp.permission.code),
      })),
      permissions,
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/roles');
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission('role.manage');
    const body = await parseJsonBody(request, updateRolePermissionsSchema);

    const role = await prisma.role.findUnique({
      where: { id: body.roleId },
      include: { rolePermissions: { include: { permission: true } } },
    });

    if (!role) {
      throw new NotFoundError('Role not found');
    }

    if (role.code === 'SUPER_ADMIN' && !body.permissionCodes.includes('role.manage')) {
      throw new BusinessRuleError('SUPER_ADMIN role must retain role.manage permission');
    }

    const validPermissions = await prisma.permission.findMany({
      where: { code: { in: body.permissionCodes } },
    });

    const beforeCodes = role.rolePermissions.map((rp) => rp.permission.code);

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      if (validPermissions.length > 0) {
        await tx.rolePermission.createMany({
          data: validPermissions.map((p) => ({
            roleId: role.id,
            permissionId: p.id,
          })),
        });
      }
    });

    const meta = await extractRequestMeta();
    await AuditService.log({
      actorId: actor.id,
      actorRole: actor.activeRole,
      action: 'RBAC_ROLE_PERMISSIONS_UPDATED',
      resourceType: 'role',
      resourceId: role.id,
      beforeState: { code: role.code, permissions: beforeCodes },
      afterState: { code: role.code, permissions: validPermissions.map((p) => p.code) },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return ok({
      roleId: role.id,
      code: role.code,
      permissions: validPermissions.map((p) => p.code),
    });
  } catch (error) {
    return handleApiError(error, 'PATCH /api/admin/roles');
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission('role.manage');
    const body = await parseJsonBody(request, adminCreateRoleSchema);
    const meta = await extractRequestMeta();
    const role = await AdminGovernanceService.createRole(
      { id: actor.id, role: actor.activeRole, ...meta },
      body
    );
    return created({ role });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/roles');
  }
}
