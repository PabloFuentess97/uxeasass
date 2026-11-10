import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth/rbac';
import { getQuote } from '@/lib/quotes/service';
import { NewQuoteForm } from '../../nueva/new-quote-form';

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const data = await getQuote(id);
  if (!data || data.quote.status !== 'draft') notFound();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6">
      <h1 className="mb-6 text-3xl font-semibold text-[var(--color-fg-strong)]">Editar borrador</h1>
      <NewQuoteForm customers={[data.customer]} initial={{ ...data.quote, items: data.items }} />
    </div>
  );
}
