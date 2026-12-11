import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { SupportTicketQueueClient } from '@/components/support/support-queue-client';

export const dynamic = 'force-dynamic';

export default async function SupportAssignmentsPage() {
  const actor = await requirePortalPageAccess(
    ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
    '/support/login'
  );
  const [myTickets, unassigned, agents] = await Promise.all([
    SupportService.listTickets(actor, { assigned: 'me', status: 'ACTIVE' }),
    SupportService.listTickets(actor, { assigned: 'unassigned', status: 'ACTIVE' }),
    SupportService.listSupportAgents(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Agent Ticket Assignments</h1>
      <SupportTicketQueueClient
        title={`Unassigned Queue (${unassigned.length})`}
        initialTickets={unassigned}
        agents={agents}
        emptyMessage="No unassigned tickets awaiting triage."
      />
      <SupportTicketQueueClient
        title={`My Assigned Tickets (${myTickets.length})`}
        initialTickets={myTickets}
        agents={agents}
        emptyMessage="You have no active assigned tickets."
      />
    </div>
  );
}
