import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/lib/env';
import { generateRecurringInvoices } from '@/lib/billing/recurring';
import { BillingNotConfiguredError } from '@/lib/billing/provider';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: { code: 'CRON_NOT_CONFIGURED',
      message: 'CRON_SECRET no está definido en este entorno.' } }, { status: 503 });
  }
  if (req.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Token inválido.' } }, { status: 401 });
  }
  try {
    return NextResponse.json(await generateRecurringInvoices());
  } catch (error: unknown) {
    console.error('[recurring-invoices]', error);
    return NextResponse.json({ error: { code: 'RECURRING_BILLING_FAILED',
      message: 'No se pudo completar la facturación recurrente.' } },
    { status: error instanceof BillingNotConfiguredError ? 503 : 500 });
  }
}
