import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { NewTicketForm } from '@/components/support/new-ticket-form';

export const dynamic = 'force-dynamic';

export default async function SupportNewTicketPage() {
  await requirePortalPageAccess(['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'], '/support/login');
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Create Inbound Ticket</h1>
        <p className="text-xs text-muted-foreground">
          Log an issue reported via phone, email, or executive escalation
        </p>
      </div>
      <NewTicketForm redirectBasePath="/support/tickets" isStaff />
    </div>
  );
}
