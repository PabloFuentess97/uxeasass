import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireStaff } from '@/lib/auth/rbac';
import { getActiveCustomersForSelect } from '@/lib/db/queries/services-admin';
import { NewQuoteForm } from './new-quote-form';

export const metadata: Metadata = {
  title: 'Nuevo presupuesto · Backoffice',
  robots: { index: false, follow: false },
};

export default async function NuevaPage() {
  await requireStaff();
  const customers = await getActiveCustomersForSelect();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6 lg:px-8">
      <Link
        href="/admin/presupuestos"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--color-fg-muted)] hover:text-[var(--color-fg-strong)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
        Presupuestos
      </Link>
      <header className="mb-8 flex max-w-3xl flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--color-fg-strong)] md:text-4xl">
          Crear presupuesto
        </h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          Se guardará como borrador con un número correlativo. Revisa el detalle antes de enviarlo
          al cliente.
        </p>
      </header>
      <NewQuoteForm customers={customers} />
    </div>
  );
}
