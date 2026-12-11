'use client';

import { useEffect, useRef, useState } from 'react';
import type { RealtimeEnvelope } from '@/lib/realtime/bus';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting';

export function useRealtimeChannel(
  channel: string | null,
  options: {
    onEvent?: (event: RealtimeEnvelope) => void;
    onReconnect?: () => void;
  } = {}
) {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [lastEvent, setLastEvent] = useState<RealtimeEnvelope | null>(null);
  const onEventRef = useRef(options.onEvent);
  const onReconnectRef = useRef(options.onReconnect);
  onEventRef.current = options.onEvent;
  onReconnectRef.current = options.onReconnect;

  useEffect(() => {
    if (!channel) return;

    let closed = false;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let hasConnectedOnce = false;

    const connect = () => {
      if (closed) return;
      setStatus(hasConnectedOnce ? 'reconnecting' : 'connecting');

      source = new EventSource(`/api/realtime/stream?channel=${encodeURIComponent(channel)}`);

      source.addEventListener('connected', () => {
        if (closed) return;
        const wasReconnect = hasConnectedOnce;
        hasConnectedOnce = true;
        attempt = 0;
        setStatus('connected');
        if (wasReconnect) {
          onReconnectRef.current?.();
        }
      });

      source.addEventListener('message', (msg) => {
        if (closed) return;
        try {
          const parsed = JSON.parse((msg as MessageEvent<string>).data) as RealtimeEnvelope;
          setLastEvent(parsed);
          onEventRef.current?.(parsed);
        } catch {
          // Ignore malformed keepalive frames
        }
      });

      source.onerror = () => {
        if (closed) return;
        source?.close();
        setStatus('reconnecting');
        const backoffMs = Math.min(30000, 1000 * Math.pow(2, attempt));
        attempt += 1;
        retryTimer = setTimeout(connect, backoffMs);
      };
    };

    connect();

    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      source?.close();
    };
  }, [channel]);

  return { status, lastEvent };
}
