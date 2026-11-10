import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/lib/env';
import { checkAllSites, checkSslAndDomains } from '@/lib/monitoring/checks';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  if (!env.CRON_SECRET)
    return NextResponse.json(
      {
        error: {
          code: 'CRON_NOT_CONFIGURED',
          message: 'CRON_SECRET no está definido en este entorno.',
        },
      },
      { status: 503 },
    );
  if (req.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`)
    return NextResponse.json(
      { error: { code: 'UNAUTHORIZED', message: 'Token inválido.' } },
      { status: 401 },
    );
  const scope = req.nextUrl.searchParams.get('scope');
  if (scope !== null && scope !== 'uptime' && scope !== 'ssl')
    return NextResponse.json(
      { error: { code: 'INVALID_SCOPE', message: 'Ámbito no válido.' } },
      { status: 400 },
    );
  try {
    const uptime = scope !== 'ssl' ? await checkAllSites() : null;
    const ssl = scope !== 'uptime' ? await checkSslAndDomains() : null;
    return NextResponse.json({
      ran: true,
      sitesChecked: Math.max(uptime?.sitesChecked ?? 0, ssl?.sitesChecked ?? 0),
      down: uptime?.down ?? 0,
      alerts: (uptime?.alerts ?? 0) + (ssl?.alerts ?? 0),
    });
  } catch (error: unknown) {
    console.error('[monitor]', error);
    return NextResponse.json(
      { error: { code: 'MONITOR_FAILED', message: 'No se pudo completar la monitorización.' } },
      { status: 500 },
    );
  }
}
