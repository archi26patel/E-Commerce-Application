'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { adminRequest } from './admin-api';
import { toast } from '@/components/shared/toast';

const ADMIN_TRANSITION_OPTIONS = [
  'CONFIRMED',
  'PROCESSING',
  'PICKING',
  'PACKED',
  'READY_FOR_PICKUP',
  'ASSIGNED_TO_DELIVERY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

export function AdminOrderStatusOverride({
  orderId,
  currentStatus,
}: {
  orderId: string;
  currentStatus: string;
}) {
  const router = useRouter();
  const [toStatus, setToStatus] = useState(currentStatus);
  const [notes, setNotes] = useState('Operational status adjustment by platform admin');
  const [saving, setSaving] = useState(false);

  async function applyUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminRequest(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ toStatus, notes }),
      });
      toast.success(`Order updated to ${toStatus}`);
      router.refresh();
    } catch (err) {
      toast.error('Failed to update order', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Admin Fulfillment Override</CardTitle>
        <StatusBadge status={currentStatus} />
      </CardHeader>
      <CardContent>
        <form onSubmit={applyUpdate} className="space-y-3">
          <select
            value={toStatus}
            onChange={(e) => setToStatus(e.target.value)}
            className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
          >
            {ADMIN_TRANSITION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            required
          />
          <Button type="submit" isLoading={saving}>
            Apply Status Transition
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
