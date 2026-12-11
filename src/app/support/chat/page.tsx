import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { SupportTicketWorkspace } from '@/components/support/support-ticket-workspace';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function SupportLiveChatPage({
  searchParams,
}: {
  searchParams: Promise<{ ticketId?: string }>;
}) {
  const actor = await requirePortalPageAccess(
    ['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'],
    '/support/login'
  );
  const sp = await searchParams;
  const activeTickets = await SupportService.listTickets(actor, { status: 'ACTIVE', limit: 25 });
  const selectedId = sp.ticketId ?? activeTickets[0]?.id;

  if (!selectedId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Live Chat Desk</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>No active support conversations right now.</p>
          <Button asChild size="sm">
            <Link href="/support/tickets/new">Create New Conversation</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const [detail, agents] = await Promise.all([
    SupportService.getTicketDetail(actor, selectedId),
    SupportService.listSupportAgents(),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 overflow-x-auto pb-1">
        {activeTickets.slice(0, 8).map((t) => (
          <Button
            key={t.id}
            asChild
            size="sm"
            variant={t.id === selectedId ? 'default' : 'outline'}
          >
            <Link href={`/support/chat?ticketId=${t.id}`}>
              {t.ticketNumber} · {t.customer.fullName.split(' ')[0]}
            </Link>
          </Button>
        ))}
      </div>
      <SupportTicketWorkspace
        initialTicket={detail}
        mode="STAFF"
        agents={agents}
        canApproveRefund={actor.permissions.includes('refund.approve')}
      />
    </div>
  );
}
