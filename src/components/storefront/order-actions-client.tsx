'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCcw, RotateCcw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export function OrderActionsClient({
  orderId,
  orderStatus,
  primaryChildId,
}: {
  orderId: string;
  orderStatus: string;
  primaryChildId: string | null;
}) {
  const router = useRouter();
  const [modalMode, setModalMode] = useState<'CANCEL' | 'RETURN' | 'REPLACE' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const canCancel = ['PENDING_PAYMENT', 'PLACED', 'CONFIRMED', 'PROCESSING', 'PICKING', 'PACKED', 'READY_FOR_PICKUP'].includes(orderStatus);
  const canPostDelivery = orderStatus === 'DELIVERED' && !!primaryChildId;

  async function submitAction() {
    if (!modalMode) return;
    setBusy(true);
    try {
      if (modalMode === 'CANCEL') {
        await apiRequest(`/api/orders/${orderId}/cancel`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        toast.success('Order cancelled and reserved stock released');
      } else if (modalMode === 'RETURN' && primaryChildId) {
        await apiRequest(`/api/orders/${orderId}/return`, {
          method: 'POST',
          body: JSON.stringify({ fulfillmentOrderId: primaryChildId, reason }),
        });
        toast.success('Return request submitted');
      } else if (modalMode === 'REPLACE' && primaryChildId) {
        await apiRequest(`/api/orders/${orderId}/replace`, {
          method: 'POST',
          body: JSON.stringify({ fulfillmentOrderId: primaryChildId, reason }),
        });
        toast.success('Replacement request submitted');
      }
      setModalMode(null);
      setReason('');
      router.refresh();
    } catch (err) {
      toast.error('Action failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!canCancel && !canPostDelivery) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canCancel && (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => {
              setModalMode('CANCEL');
              setReason('');
            }}
          >
            <XCircle className="mr-1.5 h-4 w-4" /> Cancel Order
          </Button>
        )}
        {canPostDelivery && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setModalMode('RETURN');
                setReason('');
              }}
            >
              <RotateCcw className="mr-1.5 h-4 w-4" /> Request Return
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setModalMode('REPLACE');
                setReason('');
              }}
            >
              <RefreshCcw className="mr-1.5 h-4 w-4" /> Request Replacement
            </Button>
          </>
        )}
      </div>

      <Dialog open={!!modalMode} onOpenChange={(open) => !open && setModalMode(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modalMode === 'CANCEL'
                ? 'Cancel Order'
                : modalMode === 'RETURN'
                  ? 'Request Return & Refund'
                  : 'Request Item Replacement'}
            </DialogTitle>
          </DialogHeader>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe reason (minimum 5 characters)..."
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalMode(null)} disabled={busy}>
              Close
            </Button>
            <Button
              variant={modalMode === 'CANCEL' ? 'destructive' : 'default'}
              isLoading={busy}
              disabled={reason.trim().length < 5}
              onClick={submitAction}
            >
              Submit Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
