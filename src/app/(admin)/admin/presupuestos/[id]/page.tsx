import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { VersionHistory } from '@/components/documents/version-history';
import { listVersions } from '@/lib/documents/versions';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth/rbac';
import { getQuote } from '@/lib/quotes/service';
import { QuoteDetail } from '@/components/quotes/quote-detail';
import { SendQuoteForm } from './send-quote-form';

export const metadata: Metadata = {
  title: 'Detalle de presupuesto · Backoffice',
  robots: { index: false, follow: false },
};

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const data = await getQuote(id);
  if (!data) notFound();
  const versions = await listVersions('quote', id);
  return (
    <QuoteDetail
      data={data}
      basePath="/admin/presupuestos"
      staff
      history={<VersionHistory versions={versions} />}
      edit={
        data.quote.status === 'draft' ? (
          <Button asChild variant="secondary">
            <Link href={`/admin/presupuestos/${id}/editar`}>Editar borrador</Link>
          </Button>
        ) : undefined
      }
      actions={
        data.quote.status === 'draft' ? (
          <SendQuoteForm id={id} />
        ) : data.quote.status === 'accepted' && !data.quote.invoiceId ? (
          <SendQuoteForm id={id} convert />
        ) : undefined
      }
    />
  );
}
