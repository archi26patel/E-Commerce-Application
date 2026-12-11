import { notFound } from 'next/navigation';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { SupportTicketWorkspace } from '@/components/support/support-ticket-workspace';

export const dynamic = 'force-dynamic';

export default async function DeliverySupportTicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requirePortalPageAccess(['DELIVERY_PARTNER'], '/delivery/login');
  const { id } = await params;

  let ticket;
  try {
    ticket = await SupportService.getTicketDetail(actor, id);
  } catch {
    notFound();
  }

  return (
    <SupportTicketWorkspace
      initialTicket={ticket}
      mode="CUSTOMER"
      backHref="/delivery/support"
    />
  );
}
