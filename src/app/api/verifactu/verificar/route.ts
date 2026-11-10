import { NextResponse } from 'next/server';
import { and, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { invoices } from '@/lib/db/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const query = z.object({
  n: z.string().max(300).transform((value, ctx) => {
    try {
      return z.tuple([z.string().min(1).max(20), z.string().min(1).max(200)]).parse(JSON.parse(value));
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Identificador no válido' });
      return z.NEVER;
    }
  }),
  h: z.string().regex(/^[a-f0-9]{64}$/),
  t: z.string().regex(/^-?\d+$/).transform(Number).refine(Number.isSafeInteger),
  f: z.iso.date(),
});

export async function GET(request: Request) {
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  const headers = { 'Cache-Control': 'no-store' };
  if (!parsed.success) return NextResponse.json({ verificado: false, detalle: 'Parámetros no válidos.' }, { status: 400, headers });
  const { n: [series, number], h, t, f } = parsed.data;
  const [match] = await db.select({ id: invoices.id }).from(invoices).where(and(
    eq(invoices.series, series), eq(invoices.number, number), eq(invoices.verifactuHash, h),
    eq(invoices.totalCents, t), eq(invoices.issuedAt, f), ne(invoices.status, 'draft'),
  )).limit(1);
  return NextResponse.json(match
    ? { verificado: true, detalle: 'Los datos coinciden con un registro local. No acredita validación ni envío a la AEAT.' }
    : { verificado: false }, { status: match ? 200 : 404, headers });
}
