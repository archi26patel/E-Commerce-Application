'use client';

import { useRouter } from 'next/navigation';
import { Radio } from 'lucide-react';
import { useRealtimeChannel } from '@/hooks/use-realtime';

export function LiveTrackerListener({ channel }: { channel: string }) {
  const router = useRouter();
  const { status } = useRealtimeChannel(channel, {
    onEvent: () => {
      router.refresh();
    },
    onReconnect: () => {
      router.refresh();
    },
  });

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium">
      <Radio
        className={`h-3 w-3 ${
          status === 'connected' ? 'text-emerald-500 animate-pulse' : 'text-amber-500'
        }`}
      />
      {status === 'connected' ? 'Live Sync' : 'Reconnecting...'}
    </span>
  );
}
