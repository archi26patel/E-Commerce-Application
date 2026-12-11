'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/shared/status-badge';
import { toast } from '@/components/shared/toast';
import { apiRequest } from '@/lib/api-client';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export interface SupportTicketRowDTO {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  slaDueAt: string;
  slaBreached: boolean;
  customerName: string;
  assignedToName: string;
  orderNumber: string | null;
  createdAt: string;
}

export interface SupportCancellationRowDTO {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  orderAmount: number;
  reason: string;
  status: string;
  refundInitiated: boolean;
  createdAt: string;
}

export interface SupportEscalationRowDTO {
  id: string;
  ticketId: string;
  ticketNumber: string;
  subject: string;
  priority: string;
  targetTeam: string;
  reason: string;
  status: string;
  resolutionNotes: string | null;
  escalatedByName: string;
  createdAt: string;
}

export function SupportTicketQueueClient({
  initialTickets,
  agents,
  title,
  emptyMessage,
}: {
  initialTickets: SupportTicketRowDTO[];
  agents: Array<{ id: string; fullName: string }>;
  title: string;
  emptyMessage?: string;
}) {
  const [tickets, setTickets] = useState(initialTickets);
  const [query, setQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const filtered = tickets.filter((t) => {
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      t.ticketNumber.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.customerName.toLowerCase().includes(q) ||
      (t.orderNumber ?? '').toLowerCase().includes(q);
    const matchesPrio = priorityFilter === 'ALL' || t.priority === priorityFilter;
    return matchesQ && matchesPrio;
  });

  async function quickAssign(ticketId: string, assignedToId: string) {
    if (!assignedToId) return;
    setAssigningId(ticketId);
    try {
      await apiRequest(`/api/support/tickets/${ticketId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ assignedToId }),
      });
      const agent = agents.find((a) => a.id === assignedToId);
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                assignedToName: agent?.fullName ?? 'Assigned',
                status: t.status === 'OPEN' ? 'IN_PROGRESS' : t.status,
              }
            : t
        )
      );
      toast.success('Ticket assigned');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Assignment failed');
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base">{title}</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search ticket, customer, order..."
              className="h-9 pl-8 text-xs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-xs"
          >
            <option value="ALL">All Priorities</option>
            <option value="URGENT">URGENT</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {emptyMessage ?? 'No matching support tickets found.'}
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3">Ticket #</th>
                <th className="py-2 pr-3">Subject</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Priority</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Assignee</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-3 font-mono font-bold text-primary">
                    <Link href={`/support/tickets/${t.id}`} className="hover:underline">
                      {t.ticketNumber}
                    </Link>
                    {t.slaBreached && (
                      <span className="mt-0.5 flex items-center gap-0.5 text-[10px] font-bold text-rose-600">
                        <AlertTriangle className="h-3 w-3" /> SLA
                      </span>
                    )}
                  </td>
                  <td className="max-w-xs py-2.5 pr-3">
                    <p className="truncate font-semibold">{t.subject}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {t.category} {t.orderNumber ? `· ${t.orderNumber}` : ''}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3">{t.customerName}</td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={t.priority} />
                  </td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="py-2.5 pr-3">
                    {agents.length > 0 ? (
                      <select
                        defaultValue=""
                        disabled={assigningId === t.id}
                        onChange={(e) => quickAssign(t.id, e.target.value)}
                        className="h-8 rounded border border-input bg-background px-1.5 text-[11px]"
                      >
                        <option value="">{t.assignedToName}</option>
                        {agents.map((a) => (
                          <option key={a.id} value={a.id}>
                            Assign: {a.fullName}
                          </option>
                        ))}
                      </select>
                    ) : (
                      t.assignedToName
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/support/tickets/${t.id}`}>Open</Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

export function SupportCancellationsClient({
  initialRows,
}: {
  initialRows: SupportCancellationRowDTO[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function decide(id: string, decision: 'APPROVED' | 'REJECTED') {
    setBusyId(id);
    try {
      await apiRequest(`/api/support/cancellations/${id}/decide`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status: decision } : r)));
      toast.success(`Cancellation marked ${decision}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Decision failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cancellation Requests Queue</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No cancellation requests recorded.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3">Order #</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Reason</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-3 font-mono font-bold">
                    <Link href={`/support/orders/${r.orderId}`} className="text-primary hover:underline">
                      {r.orderNumber}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3">{r.customerName}</td>
                  <td className="max-w-xs py-2.5 pr-3">{r.reason}</td>
                  <td className="py-2.5 pr-3 font-semibold">{formatINR(r.orderAmount)}</td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === r.id || r.status === 'APPROVED'}
                        onClick={() => decide(r.id, 'APPROVED')}
                      >
                        <Check className="mr-1 h-3 w-3" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === r.id || r.status === 'REJECTED'}
                        onClick={() => decide(r.id, 'REJECTED')}
                      >
                        <X className="mr-1 h-3 w-3" /> Reject
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

export function SupportEscalationsClient({
  initialRows,
}: {
  initialRows: SupportEscalationRowDTO[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function resolve(id: string) {
    const notes = notesById[id]?.trim() || 'Resolved after review with specialist team';
    setBusyId(id);
    try {
      await apiRequest(`/api/support/escalations/${id}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify({ resolutionNotes: notes }),
      });
      setRows((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: 'RESOLVED', resolutionNotes: notes } : r))
      );
      toast.success('Escalation resolved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to resolve escalation');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tier-2 Escalations</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No escalations active right now.
          </p>
        ) : (
          rows.map((e) => (
            <div key={e.id} className="rounded-xl border border-border p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/support/tickets/${e.ticketId}`}
                    className="font-mono font-bold text-primary hover:underline"
                  >
                    {e.ticketNumber}
                  </Link>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-semibold">
                    {e.targetTeam}
                  </span>
                  <StatusBadge status={e.priority} />
                  <StatusBadge status={e.status} />
                </div>
                <span className="text-muted-foreground">{formatIndianDateTime(e.createdAt)}</span>
              </div>
              <p className="mt-1 font-semibold">{e.subject}</p>
              <p className="mt-1 text-muted-foreground">
                By {e.escalatedByName}: {e.reason}
              </p>
              {e.status === 'OPEN' ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Input
                    placeholder="Resolution summary notes..."
                    className="h-8 max-w-md text-xs"
                    value={notesById[e.id] ?? ''}
                    onChange={(ev) =>
                      setNotesById((prev) => ({ ...prev, [e.id]: ev.target.value }))
                    }
                  />
                  <Button size="sm" disabled={busyId === e.id} onClick={() => resolve(e.id)}>
                    Mark Escalation Resolved
                  </Button>
                </div>
              ) : (
                e.resolutionNotes && (
                  <p className="mt-2 font-medium text-emerald-600">
                    Resolution: {e.resolutionNotes}
                  </p>
                )
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
