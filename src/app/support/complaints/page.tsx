import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { SupportTicketQueueClient } from '@/components/support/support-queue-client';

export const dynamic = 'force-dynamic';

export default async function SupportComplaintsPage() {
  const actor = await requirePortalPageAccess(
    ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
    '/support/login'
  );
  const [quality, missing, delay, agents] = await Promise.all([
    SupportService.listTickets(actor, { category: 'QUALITY_COMPLAINT' }),
    SupportService.listTickets(actor, { category: 'MISSING_ITEM' }),
    SupportService.listTickets(actor, { category: 'DELIVERY_DELAY' }),
    SupportService.listSupportAgents(),
  ]);
  const combined = [...quality, ...missing, ...delay].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Quality &amp; Delivery Complaints</h1>
      <SupportTicketQueueClient
        title="Quality, Missing Items & SLA Delay Complaints"
        initialTickets={combined}
        agents={agents}
        emptyMessage="Zero active quality or fulfillment complaints."
      />
    </div>
  );
}
