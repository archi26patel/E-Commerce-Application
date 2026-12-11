import { Badge } from '@/components/ui/badge';

const STATUS_VARIANTS: Record<
  string,
  'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'info' | 'outline'
> = {
  ACTIVE: 'success',
  APPROVED: 'success',
  DELIVERED: 'success',
  CAPTURED: 'success',
  PAID: 'success',
  RESOLVED: 'success',
  CONFIRMED: 'info',
  PLACED: 'info',
  PROCESSING: 'info',
  PICKING: 'info',
  PACKED: 'info',
  READY_FOR_PICKUP: 'secondary',
  ASSIGNED_TO_DELIVERY: 'info',
  PICKED_UP: 'info',
  OUT_FOR_DELIVERY: 'secondary',
  PENDING: 'warning',
  PENDING_PAYMENT: 'warning',
  PENDING_APPROVAL: 'warning',
  KYC_SUBMITTED: 'warning',
  CANCELLATION_REQUESTED: 'warning',
  RETURN_REQUESTED: 'warning',
  REFUND_PENDING: 'warning',
  OPEN: 'warning',
  IN_PROGRESS: 'info',
  ESCALATED: 'destructive',
  REJECTED: 'destructive',
  SUSPENDED: 'destructive',
  CANCELLED: 'destructive',
  PAYMENT_FAILED: 'destructive',
  FAILED: 'destructive',
  REFUNDED: 'outline',
  RETURNED: 'outline',
};

export function StatusBadge({ status }: { status: string }) {
  const variant = STATUS_VARIANTS[status] ?? 'outline';
  return <Badge variant={variant}>{status.replaceAll('_', ' ')}</Badge>;
}
