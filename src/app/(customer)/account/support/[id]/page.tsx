import { notFound } from 'next/navigation';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { SupportTicketWorkspace } from '@/components/support/support-ticket-workspace';

export const dynamic = 'force-dynamic';

export default async function CustomerTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requirePortalPageAccess(['CUSTOMER', 'SUPER_ADMIN', 'ADMIN'], '/auth/login');
  const { id } = await params;

  let ticket;
  try {
    ticket = await SupportService.getTicketDetail(actor, id);
  } catch {
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <SupportTicketWorkspace initialTicket={ticket} mode="CUSTOMER" />
    </div>
  );
}
