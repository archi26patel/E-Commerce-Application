import { prisma } from '@/lib/prisma';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { RolesClient } from '@/components/admin/roles-client';

export const dynamic = 'force-dynamic';

export default async function AdminRolesPage() {
  await requirePortalPageAccess(['SUPER_ADMIN'], '/admin/login');
  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      orderBy: { code: 'asc' },
      include: {
        rolePermissions: { include: { permission: true } },
        _count: { select: { userRoles: true } },
      },
    }),
    prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] }),
  ]);

  const roleRows = roles.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    isSystem: r.isSystem,
    userCount: r._count.userRoles,
    permissions: r.rolePermissions.map((rp) => rp.permission.code),
  }));

  return <RolesClient initialRoles={roleRows} permissions={permissions} />;
}
