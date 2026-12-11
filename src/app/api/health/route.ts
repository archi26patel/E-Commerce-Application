import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '@/lib/prisma';
import { getIntegrationStatus } from '@/lib/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const dbHealthy = await checkDatabaseHealth();
  const integrations = getIntegrationStatus();

  return NextResponse.json(
    {
      success: dbHealthy,
      data: {
        service: 'quickora-web',
        status: dbHealthy ? 'ok' : 'degraded',
        database: dbHealthy ? 'connected' : 'disconnected',
        integrations,
        timestamp: new Date().toISOString(),
      },
    },
    { status: dbHealthy ? 200 : 503 }
  );
}
