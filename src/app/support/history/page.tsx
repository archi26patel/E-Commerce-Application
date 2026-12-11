import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { SupportTicketQueueClient } from '@/components/support/support-queue-client';

export const dynamic = 'force-dynamic';

export default async function SupportHistoryPage() {
  const actor = await requirePortalPageAccess(
    ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
    '/support/login'
  );
  const resolved = await SupportService.listTickets(actor, { status: 'HISTORY' });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Resolved &amp; Closed Ticket Archive</h1>
      <SupportTicketQueueClient
        title="Completed Tickets"
        initialTickets={resolved}
        agents={[]}
        emptyMessage="No closed tickets in archive yet."
      />
    </div>
  );
}
