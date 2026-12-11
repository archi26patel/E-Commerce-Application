'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function RazorpayPayButton({
  orderId,
  orderNumber,
}: {
  orderId: string;
  orderNumber: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [missingCredsNotice, setMissingCredsNotice] = useState(false);

  async function startPayment() {
    setBusy(true);
    setMissingCredsNotice(false);
    try {
      const data = await apiRequest<{
        transaction: { gatewayOrderId: string; amountPaise: number; currency: string };
        keyId: string | null;
        razorpayConfigured: boolean;
      }>('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ orderId }),
      });

      if (!data.razorpayConfigured || !data.keyId) {
        setMissingCredsNotice(true);
        toast.info('Razorpay sandbox credentials not configured in environment');
        return;
      }

      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Could not load Razorpay Checkout SDK'));
          document.body.appendChild(script);
        });
      }

      const rzp = new window.Razorpay!({
        key: data.keyId,
        amount: data.transaction.amountPaise,
        currency: data.transaction.currency,
        name: 'QUICKORA',
        description: `Payment for ${orderNumber}`,
        order_id: data.transaction.gatewayOrderId,
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await apiRequest('/api/payments/verify', {
              method: 'POST',
              body: JSON.stringify({
                orderId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            toast.success('Payment verified and order confirmed!');
            router.refresh();
          } catch (err) {
            toast.error('Payment verification failed', (err as Error).message);
          }
        },
        modal: {
          ondismiss: async () => {
            toast.info('Payment checkout closed');
          },
        },
      });
      rzp.open();
    } catch (err) {
      toast.error('Payment initialization failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button size="sm" isLoading={busy} onClick={startPayment}>
        <CreditCard className="mr-1.5 h-4 w-4" /> Complete Online Payment (UPI / Cards / NetBanking)
      </Button>
      {missingCredsNotice && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Razorpay test/live keys (<code>RAZORPAY_KEY_ID</code>,{' '}
            <code>RAZORPAY_KEY_SECRET</code>, <code>RAZORPAY_WEBHOOK_SECRET</code>) are awaiting
            configuration in <code>.env</code>. See <code>INTEGRATION_GUIDE.md</code>.
          </span>
        </div>
      )}
    </div>
  );
}
