import { notFound } from 'next/navigation';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { SupportTicketWorkspace } from '@/components/support/support-ticket-workspace';

export const dynamic = 'force-dynamic';

export default async function SupportTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requirePortalPageAccess(
    ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
    '/support/login'
  );
  const { id } = await params;

  let ticket;
  let agents;
  try {
    [ticket, agents] = await Promise.all([
      SupportService.getTicketDetail(actor, id),
      SupportService.listSupportAgents(),
    ]);
  } catch {
    notFound();
  }

  return (
    <SupportTicketWorkspace
      initialTicket={ticket}
      mode="STAFF"
      agents={agents}
      canApproveRefund={actor.permissions.includes('refund.approve')}
    />
  );
}
