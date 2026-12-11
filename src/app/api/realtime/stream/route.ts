import { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/api-response';
import { requireAuth } from '@/modules/rbac/guard';
import { RealtimeBus, type RealtimeEnvelope } from '@/lib/realtime/bus';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const actor = await requireAuth();
    const channel = request.nextUrl.searchParams.get('channel') ?? `user:${actor.id}`;
    await RealtimeBus.authorizeSubscription(actor, channel);

    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (eventName: string, data: unknown) => {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };

        send('connected', { channel, userId: actor.id, connectedAt: new Date().toISOString() });

        const unsubscribe = RealtimeBus.subscribe(channel, (envelope: RealtimeEnvelope) => {
          try {
            send('message', envelope);
          } catch {
            // Stream closed mid-write
          }
        });

        const heartbeat = setInterval(() => {
          try {
            send('ping', { ts: Date.now() });
          } catch {
            clearInterval(heartbeat);
          }
        }, 20000);

        request.signal.addEventListener('abort', () => {
          clearInterval(heartbeat);
          unsubscribe();
          try {
            controller.close();
          } catch {
            // Already closed
          }
        });
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    return handleApiError(error, 'GET /api/realtime/stream');
  }
}
