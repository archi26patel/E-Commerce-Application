import { BarChart3, Clock, Download, ShieldAlert, Ticket } from 'lucide-react';
import { requirePortalPageAccess } from '@/modules/rbac/guard';
import { SupportService } from '@/modules/support/support.service';
import { KpiCard } from '@/components/shared/kpi-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function SupportReportsPage() {
  await requirePortalPageAccess(['CUSTOMER_SUPPORT', 'ADMIN', 'SUPER_ADMIN'], '/support/login');
  const report = await SupportService.getDashboardAndReports();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Support SLA &amp; Performance Reports</h1>
          <p className="text-xs text-muted-foreground">
            First Response Time, MTTR, category mix, and per-agent workload
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <a href="/api/support/reports?format=csv">
            <Download className="mr-1.5 h-4 w-4" /> Export Tickets CSV
          </a>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Open Backlog" value={report.kpis.openTicketsCount} icon={Ticket} />
        <KpiCard
          title="Avg First Response"
          value={`${report.kpis.avgFirstResponseMins}m`}
          icon={Clock}
        />
        <KpiCard
          title="Mean Time to Resolve"
          value={`${report.kpis.avgMttrHours}h`}
          icon={BarChart3}
        />
        <KpiCard
          title="Open Escalations"
          value={report.kpis.openEscalationsCount}
          icon={ShieldAlert}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Agent Workload Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Agent</th>
                  <th className="py-2 pr-3">Assigned</th>
                  <th className="py-2 pr-3">Active</th>
                  <th className="py-2">Resolved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.agentWorkload.map((a) => (
                  <tr key={a.agentId}>
                    <td className="py-2 pr-3 font-semibold">{a.fullName}</td>
                    <td className="py-2 pr-3">{a.totalAssigned}</td>
                    <td className="py-2 pr-3 text-amber-600">{a.activeCount}</td>
                    <td className="py-2 font-bold text-emerald-600">{a.resolvedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tickets by Category</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {report.categoryBreakdown.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">No ticket volume recorded.</p>
            ) : (
              report.categoryBreakdown.map((c) => (
                <div
                  key={c.category}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <span className="font-semibold">{c.category.replaceAll('_', ' ')}</span>
                  <span className="font-mono font-bold text-primary">{c.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
