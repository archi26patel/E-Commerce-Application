import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { AdminGovernanceService } from '@/modules/admin/admin-governance.service';
import { AuditLogsClient } from '@/components/admin/audit-logs-client';

export const dynamic = 'force-dynamic';

export default async function AdminInventoryMovementsPage() {
  await requirePortalPageAccess(['SUPER_ADMIN', 'ADMIN'], '/admin/login');
  const logs = await AdminGovernanceService.listAuditLogs({ resourceType: 'warehouse_inventory' });
  return <AuditLogsClient initialLogs={logs} />;
}
