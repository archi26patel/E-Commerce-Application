import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Clock, Ticket } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { KpiCard } from '@/components/shared/kpi-card';
import { Button } from '@/components/ui/button';
import { SupportTicketQueueClient } from '@/components/support/support-queue-client';

export const dynamic = 'force-dynamic';

export default async function SupportDashboardPage() {
  await requirePortalPageAccess(['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'], '/support/login');
  const [report, agents] = await Promise.all([
    SupportService.getDashboardAndReports(),
    SupportService.listSupportAgents(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Customer Support Desk</h1>
          <p className="text-xs text-muted-foreground">
            Live ticket SLA queue, customer escalations, and refund triage
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/support/tickets/new">+ Create Ticket</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/support/chat">Open Live Chat</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Open Tickets"
          value={report.kpis.openTicketsCount}
          subtitle={`${report.kpis.openEscalationsCount} open escalations`}
          icon={Ticket}
        />
        <KpiCard
          title="SLA At-Risk"
          value={report.kpis.slaAtRiskCount}
          subtitle="Past SLA deadline"
          icon={AlertTriangle}
        />
        <KpiCard
          title="Avg First Response"
          value={`${report.kpis.avgFirstResponseMins}m`}
          subtitle="Median response time"
          icon={Clock}
        />
        <KpiCard
          title="Resolved Today"
          value={report.kpis.resolvedTodayCount}
          subtitle={`Avg MTTR ${report.kpis.avgMttrHours}h`}
          icon={CheckCircle2}
        />
      </div>

      <SupportTicketQueueClient
        title="Priority Support Queue"
        initialTickets={report.tickets}
        agents={agents}
      />
    </div>
  );
}
