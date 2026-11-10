import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/auth/rbac';
import { getQuote, recordQuoteView } from '@/lib/quotes/service';
import { getClientIp } from '@/lib/rate-limit';
import { QuoteDetail } from '@/components/quotes/quote-detail';
import { RespondQuoteForm } from './respond-quote-form';

export const metadata: Metadata = {
  title: 'Detalle de presupuesto · Área cliente',
  robots: { index: false, follow: false },
};

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireClient();
  const { id } = await params;
  const data = await getQuote(id, session.user.id);
  if (!data) notFound();
  await recordQuoteView(id, session.user.id, await getClientIp());
  const expired =
    data.quote.validUntil && data.quote.validUntil < new Date().toISOString().slice(0, 10);
  return (
    <QuoteDetail
      data={data}
      basePath="/area-cliente/presupuestos"
      actions={
        data.quote.status === 'sent' ? (
          <>
            {expired && (
              <p role="status" className="mb-4 text-sm text-[var(--color-warning)]">
                La validez de este presupuesto ha finalizado. Contacta con Wyweb para solicitar uno
                actualizado.
              </p>
            )}
            <RespondQuoteForm id={id} expired={!!expired} />
          </>
        ) : undefined
      }
    />
  );
}
