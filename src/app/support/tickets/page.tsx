import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { Button } from '@/components/ui/button';
import { SupportTicketQueueClient } from '@/components/support/support-queue-client';

export const dynamic = 'force-dynamic';

export default async function SupportTicketsPage() {
  const actor = await requirePortalPageAccess(
    ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
    '/support/login'
  );
  const [tickets, agents] = await Promise.all([
    SupportService.listTickets(actor, {}),
    SupportService.listSupportAgents(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-extrabold">All Support Tickets</h1>
        <Button asChild size="sm">
          <Link href="/support/tickets/new">+ New Inbound Ticket</Link>
        </Button>
      </div>
      <SupportTicketQueueClient
        title="All Tickets"
        initialTickets={tickets}
        agents={agents}
      />
    </div>
  );
}
