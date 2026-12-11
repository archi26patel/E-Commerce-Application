import Link from 'next/link';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { DeliveryService } from '@/modules/delivery/delivery.service';
import { SupportService } from '@/modules/support/support.service';
import { NewTicketForm } from '@/components/support/new-ticket-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatIndianDateTime } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function DeliverySupportPage() {
  const user = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const [partner, tickets] = await Promise.all([
    DeliveryService.resolvePartner(user.id),
    SupportService.listTickets(user, {}),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-extrabold">Rider Desk Support</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Partner Assignment Context</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>
            Partner Code: <strong className="font-mono text-foreground">{partner.partnerCode}</strong> ·{' '}
            Assigned Dark Store:{' '}
            <strong>
              {partner.assignedWarehouse?.name ?? 'Open Fleet'} (
              {partner.assignedWarehouse?.code ?? 'ALL'})
            </strong>
          </p>
        </CardContent>
      </Card>

      <NewTicketForm redirectBasePath="/delivery/support" />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">My Rider Tickets ({tickets.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {tickets.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">No rider support tickets raised.</p>
          ) : (
            tickets.map((t) => (
              <Link
                key={t.id}
                href={`/delivery/support/${t.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5 transition-colors hover:bg-muted/40"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary">
                      {t.ticketNumber}
                    </span>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="mt-1 font-semibold">{t.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    Opened {formatIndianDateTime(t.createdAt)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-primary">Open Chat -&gt;</span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
