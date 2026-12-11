import Link from 'next/link';
import { LifeBuoy } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { NewTicketForm } from '@/components/support/new-ticket-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatIndianDateTime } from '@/utils/format';

export const dynamic = 'force-dynamic';

export default async function CustomerSupportPage() {
  const actor = await requirePortalPageAccess(['CUSTOMER', 'SUPER_ADMIN', 'ADMIN'], '/auth/login');

  const [tickets, recentOrders] = await Promise.all([
    SupportService.listTickets(actor, {}),
    prisma.order.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, orderNumber: true, totalAmount: true, status: true },
    }),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold">Help &amp; Customer Support</h1>
            <p className="text-xs text-muted-foreground">
              Chat live with QUICKORA specialists on delivery, quality, or refund questions
            </p>
          </div>
        </div>
        <Link href="/account/orders" className="text-xs font-semibold text-primary hover:underline">
          Back to My Orders
        </Link>
      </div>

      <NewTicketForm
        redirectBasePath="/account/support"
        recentOrders={recentOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          totalAmount: Number(o.totalAmount),
          status: o.status,
        }))}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">My Support Tickets ({tickets.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {tickets.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">
              You haven&apos;t opened any support tickets yet.
            </p>
          ) : (
            tickets.map((t) => (
              <Link
                key={t.id}
                href={`/account/support/${t.id}`}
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
                    {t.category.replaceAll('_', ' ')} · Opened {formatIndianDateTime(t.createdAt)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-primary">Open Conversation -&gt;</span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
