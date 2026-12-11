'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/shared/toast';
import { apiRequest } from '@/lib/api-client';

export function NewTicketForm({
  redirectBasePath,
  recentOrders = [],
  isStaff = false,
}: {
  redirectBasePath: string;
  recentOrders?: Array<{ id: string; orderNumber: string; totalAmount: number; status: string }>;
  isStaff?: boolean;
}) {
  const router = useRouter();
  const [category, setCategory] = useState('ORDER_ISSUE');
  const [priority, setPriority] = useState('MEDIUM');
  const [orderNumber, setOrderNumber] = useState(recentOrders[0]?.orderNumber ?? '');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ ticket: { id: string; ticketNumber: string } }>(
        '/api/support/tickets',
        {
          method: 'POST',
          body: JSON.stringify({
            category,
            priority: isStaff ? priority : 'MEDIUM',
            ...(orderNumber.trim() ? { orderNumber: orderNumber.trim() } : {}),
            subject,
            description,
          }),
        }
      );
      toast.success(`Ticket ${res.ticket.ticketNumber} created`);
      router.push(`${redirectBasePath}/${res.ticket.id}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create ticket');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Open a Support Ticket</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ticket-cat">Issue Category</Label>
              <select
                id="ticket-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ORDER_ISSUE">Order Issue</option>
                <option value="DELIVERY_DELAY">Delivery Delay</option>
                <option value="MISSING_ITEM">Missing Item</option>
                <option value="QUALITY_COMPLAINT">Quality / Spoilage Complaint</option>
                <option value="PAYMENT_REFUND">Payment or Refund</option>
                <option value="CANCELLATION">Cancellation Help</option>
                <option value="ACCOUNT_KYC">Account / KYC</option>
                <option value="GENERAL">General Query</option>
              </select>
            </div>

            {isStaff ? (
              <div className="space-y-1.5">
                <Label htmlFor="ticket-prio">Priority</Label>
                <select
                  id="ticket-prio"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="LOW">LOW (24h SLA)</option>
                  <option value="MEDIUM">MEDIUM (12h SLA)</option>
                  <option value="HIGH">HIGH (4h SLA)</option>
                  <option value="URGENT">URGENT (1h SLA)</option>
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="ticket-order-select">Related Order (Optional)</Label>
                {recentOrders.length > 0 ? (
                  <select
                    id="ticket-order-select"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">No specific order</option>
                    {recentOrders.map((o) => (
                      <option key={o.id} value={o.orderNumber}>
                        {o.orderNumber} (₹{o.totalAmount} · {o.status})
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id="ticket-order-select"
                    placeholder="Order number e.g. QK-2026-100001"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                  />
                )}
              </div>
            )}
          </div>

          {isStaff && (
            <div className="space-y-1.5">
              <Label htmlFor="staff-order-num">Order Number (Optional)</Label>
              <Input
                id="staff-order-num"
                placeholder="e.g. QK-2026-100001"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="ticket-subject">Subject</Label>
            <Input
              id="ticket-subject"
              placeholder="Brief summary of the issue"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              minLength={4}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ticket-desc">Description</Label>
            <textarea
              id="ticket-desc"
              rows={4}
              placeholder="Share order details, items affected, or exact issue..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              minLength={10}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <Button type="submit" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Create Support Ticket'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
