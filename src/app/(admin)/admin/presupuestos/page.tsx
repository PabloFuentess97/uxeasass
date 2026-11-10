import Link from 'next/link';
import type { Metadata } from 'next';
import { Plus } from 'lucide-react';
import { requireStaff } from '@/lib/auth/rbac';
import { Button } from '@/components/ui/button';
import { QuotesList } from '@/components/quotes/quotes-list';
import { listQuotes } from '@/lib/quotes/service';

export const metadata: Metadata = {
  title: 'Presupuestos · Backoffice',
  robots: { index: false, follow: false },
};

export default async function PresupuestosPage() {
  await requireStaff();
  const rows = await listQuotes();
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex max-w-3xl flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--color-fg-strong)] md:text-4xl">
            Presupuestos
          </h1>
          <p className="text-sm text-[var(--color-fg-muted)]">
            Prepara ofertas para tus clientes, consulta sus respuestas y convierte los presupuestos
            aceptados en facturas. Consulta su historial.
          </p>
        </div>
        <Button asChild variant="accent" className="shrink-0">
          <Link href="/admin/presupuestos/nueva">
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Nuevo presupuesto
          </Link>
        </Button>
      </header>
      <QuotesList rows={rows} basePath="/admin/presupuestos" staff />
    </div>
  );
}
