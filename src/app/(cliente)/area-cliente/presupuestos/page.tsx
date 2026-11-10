import type { Metadata } from 'next';
import { requireClient } from '@/lib/auth/rbac';
import { listQuotes } from '@/lib/quotes/service';
import { QuotesList } from '@/components/quotes/quotes-list';

export const metadata: Metadata = {
  title: 'Presupuestos · Área cliente',
  robots: { index: false, follow: false },
};

export default async function PresupuestosPage() {
  const session = await requireClient();
  const rows = await listQuotes(session.user.id);
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-8 flex max-w-3xl flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--color-fg-strong)] md:text-4xl">
          Presupuestos
        </h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          Consulta las condiciones de tus servicios, acepta o rechaza los presupuestos pendientes y
          descarga los documentos.
        </p>
      </header>
      <QuotesList rows={rows} basePath="/area-cliente/presupuestos" />
    </div>
  );
}
