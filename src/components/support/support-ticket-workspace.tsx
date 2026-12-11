'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  IndianRupee,
  Lock,
  MessageSquare,
  Radio,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusBadge } from '@/components/shared/status-badge';
import { toast } from '@/components/shared/toast';
import { apiRequest } from '@/lib/api-client';
import { useRealtimeChannel } from '@/hooks/use-realtime';
import { formatIndianDateTime, formatINR } from '@/utils/format';

export interface TicketMessageDTO {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  body: string;
  isInternalNote: boolean;
  createdAt: string;
}

export interface TicketDetailDTO {
  id: string;
  ticketNumber: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  slaDueAt: string;
  slaBreached: boolean;
  firstRespondedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  satisfactionRating: number | null;
  createdAt: string;
  customer: { id: string; fullName: string; phone: string; email: string | null };
  assignedTo: { id: string; fullName: string } | null;
  order: {
    id: string;
    orderNumber: string;
    status: string;
    paymentMethod: string;
    paymentStatus: string;
    totalAmount: number;
    refundableRupees: number;
    placedAt: string;
    fulfillmentOrders: Array<{
      id: string;
      childOrderNumber: string;
      status: string;
      warehouseName: string;
      sellerName: string;
      totalAmount: number;
    }>;
    refunds: Array<{
      id: string;
      amountRupees: number;
      reason: string;
      status: string;
      createdAt: string;
    }>;
  } | null;
  messages: TicketMessageDTO[];
  escalations: Array<{
    id: string;
    targetTeam: string;
    reason: string;
    status: string;
    resolutionNotes: string | null;
    escalatedByName: string;
    createdAt: string;
  }>;
}

export function SupportTicketWorkspace({
  initialTicket,
  mode,
  agents = [],
  canApproveRefund = false,
  backHref,
}: {
  initialTicket: TicketDetailDTO;
  mode: 'STAFF' | 'CUSTOMER';
  agents?: Array<{ id: string; fullName: string }>;
  canApproveRefund?: boolean;
  backHref?: string;
}) {
  const [ticket, setTicket] = useState<TicketDetailDTO>(initialTicket);
  const [messageBody, setMessageBody] = useState('');
  const [replyTab, setReplyTab] = useState<'PUBLIC' | 'INTERNAL'>('PUBLIC');
  const [busy, setBusy] = useState(false);

  // Escalation & Refund form controls
  const [escalateTeam, setEscalateTeam] = useState<
    'ADMIN_OPS' | 'FINANCE_REFUNDS' | 'WAREHOUSE_LEAD' | 'ENGINEERING'
  >('FINANCE_REFUNDS');
  const [escalateReason, setEscalateReason] = useState('');
  const [refundAmountRupees, setRefundAmountRupees] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const refreshTicket = useCallback(async () => {
    try {
      const data = await apiRequest<{ ticket: TicketDetailDTO }>(
        `/api/support/tickets/${initialTicket.id}`
      );
      setTicket(data.ticket);
    } catch {
      // Transient refresh error ignored cleanly
    }
  }, [initialTicket.id]);

  const { status: liveStatus } = useRealtimeChannel(`support:${ticket.id}`, {
    onEvent: () => {
      void refreshTicket();
    },
    onReconnect: () => {
      void refreshTicket();
    },
  });

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!messageBody.trim()) return;
    setBusy(true);
    try {
      await apiRequest(`/api/support/tickets/${ticket.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          body: messageBody.trim(),
          isInternalNote: mode === 'STAFF' && replyTab === 'INTERNAL',
        }),
      });
      setMessageBody('');
      await refreshTicket();
      toast.success(
        mode === 'STAFF' && replyTab === 'INTERNAL' ? 'Internal note saved' : 'Reply sent'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to post message');
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(nextStatus: string, rating?: number) {
    setBusy(true);
    try {
      await apiRequest(`/api/support/tickets/${ticket.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          ...(rating ? { satisfactionRating: rating } : {}),
        }),
      });
      await refreshTicket();
      toast.success(`Ticket moved to ${nextStatus}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignAgent(assignedToId: string) {
    if (!assignedToId) return;
    setBusy(true);
    try {
      await apiRequest(`/api/support/tickets/${ticket.id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ assignedToId }),
      });
      await refreshTicket();
      toast.success('Ticket assignee updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to assign ticket');
    } finally {
      setBusy(false);
    }
  }

  async function handleEscalate(e: React.FormEvent) {
    e.preventDefault();
    if (!escalateReason.trim()) return;
    setBusy(true);
    try {
      await apiRequest(`/api/support/tickets/${ticket.id}/escalate`, {
        method: 'POST',
        body: JSON.stringify({
          targetTeam: escalateTeam,
          reason: escalateReason.trim(),
        }),
      });
      setEscalateReason('');
      await refreshTicket();
      toast.success(`Ticket escalated to ${escalateTeam}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Escalation failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleRefundRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!refundReason.trim()) return;
    setBusy(true);
    try {
      const parsedRupees = Number(refundAmountRupees);
      const res = await apiRequest<{ mode: string }>(
        `/api/support/tickets/${ticket.id}/refund`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...(parsedRupees > 0 ? { amountPaise: Math.round(parsedRupees * 100) } : {}),
            reason: refundReason.trim(),
          }),
        }
      );
      setRefundAmountRupees('');
      setRefundReason('');
      await refreshTicket();
      toast.success(
        res.mode === 'EXECUTED'
          ? 'Refund executed and ledger updated'
          : 'Refund approval escalated to Finance team'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Refund action failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-primary">
              {ticket.ticketNumber}
            </span>
            <StatusBadge status={ticket.status} />
            <StatusBadge status={ticket.priority} />
            {ticket.slaBreached && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertTriangle className="h-3 w-3" /> SLA Breached
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-[11px]">
              <Radio
                className={`h-3 w-3 ${
                  liveStatus === 'connected' ? 'text-emerald-500 animate-pulse' : 'text-amber-500'
                }`}
              />
              {liveStatus === 'connected' ? 'Live Chat' : 'Syncing'}
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{ticket.subject}</h1>
          <p className="text-xs text-muted-foreground">
            Category: {ticket.category.replaceAll('_', ' ')} · SLA Target:{' '}
            {formatIndianDateTime(ticket.slaDueAt)}
          </p>
        </div>

        <Button asChild variant="outline" size="sm">
          <Link href={backHref ?? (mode === 'STAFF' ? '/support/tickets' : '/account/support')}>
            Back to Tickets
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2/3: Real-time Message Thread */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="h-4 w-4 text-primary" /> Conversation History (
                {ticket.messages.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {ticket.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl border p-3.5 text-sm ${
                    msg.isInternalNote
                      ? 'border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30'
                      : msg.senderRole === 'SUPPORT' || msg.senderRole === 'ADMIN'
                        ? 'border-primary/25 bg-primary/5'
                        : 'border-border bg-card'
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">{msg.senderName}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold">
                        {msg.senderRole}
                      </span>
                      {msg.isInternalNote && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-900 dark:text-amber-100">
                          <Lock className="h-2.5 w-2.5" /> Internal Note
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {formatIndianDateTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                </div>
              ))}

              <form onSubmit={handleSendMessage} className="space-y-3 pt-2">
                {mode === 'STAFF' && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={replyTab === 'PUBLIC' ? 'default' : 'outline'}
                      onClick={() => setReplyTab('PUBLIC')}
                    >
                      Public Reply
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={replyTab === 'INTERNAL' ? 'default' : 'outline'}
                      onClick={() => setReplyTab('INTERNAL')}
                    >
                      <Lock className="mr-1.5 h-3.5 w-3.5" /> Internal Staff Note
                    </Button>
                  </div>
                )}

                <textarea
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  rows={3}
                  placeholder={
                    mode === 'STAFF' && replyTab === 'INTERNAL'
                      ? 'Add internal investigation note (hidden from customer)...'
                      : 'Write your reply...'
                  }
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  disabled={busy}
                />

                <div className="flex justify-end">
                  <Button type="submit" disabled={busy || !messageBody.trim()}>
                    <Send className="mr-1.5 h-4 w-4" />
                    {mode === 'STAFF' && replyTab === 'INTERNAL'
                      ? 'Save Internal Note'
                      : 'Send Reply'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {ticket.escalations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldAlert className="h-4 w-4 text-amber-600" /> Escalation History
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                {ticket.escalations.map((e) => (
                  <div key={e.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{e.targetTeam}</span>
                      <StatusBadge status={e.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{e.reason}</p>
                    {e.resolutionNotes && (
                      <p className="mt-1 text-xs font-medium text-emerald-600">
                        Resolution: {e.resolutionNotes}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right 1/3: Context & Workflow Controls */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer & Ticket Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="font-bold">{ticket.customer.fullName}</p>
                <p className="text-xs text-muted-foreground">
                  {ticket.customer.phone} {ticket.customer.email ? `· ${ticket.customer.email}` : ''}
                </p>
                {mode === 'STAFF' && (
                  <Link
                    href={`/support/customers/${ticket.customer.id}`}
                    className="mt-1 inline-block text-xs font-semibold text-primary hover:underline"
                  >
                    Inspect Customer 360° Profile -&gt;
                  </Link>
                )}
              </div>

              {mode === 'STAFF' ? (
                <>
                  <div className="space-y-1.5 border-t border-border pt-3">
                    <Label htmlFor="ticket-status" className="text-xs">
                      Ticket Status
                    </Label>
                    <select
                      id="ticket-status"
                      value={ticket.status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      disabled={busy}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="WAITING_CUSTOMER">WAITING CUSTOMER</option>
                      <option value="ESCALATED">ESCALATED</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>

                  {agents.length > 0 && (
                    <div className="space-y-1.5">
                      <Label htmlFor="ticket-assignee" className="flex items-center gap-1 text-xs">
                        <UserCheck className="h-3.5 w-3.5" /> Assigned Agent
                      </Label>
                      <select
                        id="ticket-assignee"
                        value={ticket.assignedTo?.id ?? ''}
                        onChange={(e) => handleAssignAgent(e.target.value)}
                        disabled={busy}
                        className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                      >
                        <option value="">-- Unassigned --</option>
                        {agents.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-2 border-t border-border pt-3">
                  {ticket.status !== 'CLOSED' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      disabled={busy}
                      onClick={() => handleStatusChange('CLOSED', 5)}
                    >
                      Mark Resolved &amp; Close Ticket
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      disabled={busy}
                      onClick={() => handleStatusChange('OPEN')}
                    >
                      Reopen Ticket
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {ticket.order && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Linked Order Snapshot</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold">{ticket.order.orderNumber}</span>
                  <StatusBadge status={ticket.order.status} />
                </div>
                <p>
                  Total: <strong>{formatINR(ticket.order.totalAmount)}</strong> ·{' '}
                  {ticket.order.paymentMethod} ({ticket.order.paymentStatus})
                </p>
                {ticket.order.fulfillmentOrders.map((fo) => (
                  <div key={fo.id} className="rounded border border-border p-2">
                    <div className="flex justify-between font-mono font-semibold">
                      <span>{fo.childOrderNumber}</span>
                      <span>{fo.status}</span>
                    </div>
                    <p className="text-muted-foreground">
                      {fo.warehouseName} · {fo.sellerName}
                    </p>
                  </div>
                ))}
                <Link
                  href={
                    mode === 'STAFF'
                      ? `/support/orders/${ticket.order.id}`
                      : `/account/orders/${ticket.order.id}`
                  }
                  className="inline-block font-semibold text-primary hover:underline"
                >
                  View Full Order Details -&gt;
                </Link>
              </CardContent>
            </Card>
          )}

          {mode === 'STAFF' && ticket.order && ticket.order.refundableRupees > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-1.5 text-base">
                  <IndianRupee className="h-4 w-4 text-primary" />{' '}
                  {canApproveRefund ? 'Process Order Refund' : 'Request Finance Refund'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRefundRequest} className="space-y-2.5 text-xs">
                  <p className="text-muted-foreground">
                    Max refundable balance:{' '}
                    <strong>{formatINR(ticket.order.refundableRupees)}</strong>
                  </p>
                  <Input
                    type="number"
                    step="0.01"
                    min="1"
                    max={ticket.order.refundableRupees}
                    placeholder={`Amount ₹ (leave blank for full ${ticket.order.refundableRupees})`}
                    value={refundAmountRupees}
                    onChange={(e) => setRefundAmountRupees(e.target.value)}
                  />
                  <Input
                    placeholder="Refund reason (required)"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" className="w-full" disabled={busy}>
                    {canApproveRefund ? 'Issue Refund Now' : 'Submit Refund Escalation'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {mode === 'STAFF' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Escalate Ticket</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleEscalate} className="space-y-2.5 text-xs">
                  <select
                    value={escalateTeam}
                    onChange={(e) =>
                      setEscalateTeam(
                        e.target.value as
                          | 'ADMIN_OPS'
                          | 'FINANCE_REFUNDS'
                          | 'WAREHOUSE_LEAD'
                          | 'ENGINEERING'
                      )
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-2"
                  >
                    <option value="ADMIN_OPS">Admin Operations</option>
                    <option value="FINANCE_REFUNDS">Finance &amp; Refunds</option>
                    <option value="WAREHOUSE_LEAD">Dark Store Lead</option>
                    <option value="ENGINEERING">Platform Engineering</option>
                  </select>
                  <Input
                    placeholder="Reason for Tier-2 escalation..."
                    value={escalateReason}
                    onChange={(e) => setEscalateReason(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" variant="outline" className="w-full" disabled={busy}>
                    Escalate to {escalateTeam}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
