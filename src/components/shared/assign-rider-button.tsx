'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api-client';
import { toast } from '@/components/shared/toast';

export function AssignRiderButton({ fulfillmentOrderId }: { fulfillmentOrderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function assign() {
    setBusy(true);
    try {
      await apiRequest('/api/delivery/assignments', {
        method: 'POST',
        body: JSON.stringify({ fulfillmentOrderId }),
      });
      toast.success('Nearest online delivery partner assigned');
      router.refresh();
    } catch (err) {
      toast.error('Rider dispatch failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button size="sm" isLoading={busy} onClick={assign}>
      <Truck className="mr-1 h-3.5 w-3.5" /> Dispatch Rider
    </Button>
  );
}
