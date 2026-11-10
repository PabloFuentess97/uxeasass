import { formatEuros } from '@/lib/utils';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { QuoteStatus } from './quote-status';
import type { listQuotes } from '@/lib/quotes/service';

export function QuotesList({
  rows,
  basePath,
  staff = false,
}: {
  rows: Awaited<ReturnType<typeof listQuotes>>;
  basePath: string;
  staff?: boolean;
}) {
  if (!rows.length)
    return (
      <EmptyState
        icon={<FileText />}
        title="No hay presupuestos"
        description={
          staff
            ? 'Crea un presupuesto y envíalo al cliente para que pueda aceptarlo.'
            : 'Aquí aparecerán los presupuestos que Wyweb te envíe para su revisión.'
        }
      />
    );
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <table className="w-full text-sm">
        <caption className="sr-only">Presupuestos {staff ? 'de clientes' : 'de tu cuenta'}</caption>
        <thead className="bg-[var(--color-bg-subtle)]">
          <tr>
            {[
              'Nº de presupuesto',
              'Título',
              ...(staff ? ['Cliente'] : []),
              'Estado',
              'Total',
              'Creado',
              'Hasta',
            ].map((label) => (
              <th
                key={label}
                scope="col"
                className="px-4 py-3 text-left font-mono text-[10px] tracking-[0.12em] text-[var(--color-fg-muted)] uppercase"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ quote, customerName }) => (
            <tr
              key={quote.id}
              className="border-t border-[var(--color-border)] hover:bg-[var(--color-bg-subtle)]"
            >
              <td className="px-4 py-3 font-mono whitespace-nowrap">
                <Link
                  className="text-[var(--color-accent)] hover:underline focus-visible:[box-shadow:var(--ring)] focus-visible:outline-none"
                  href={`${basePath}/${quote.id}`}
                >
                  {quote.number}
                </Link>
              </td>
              <td className="px-4 py-3 text-[var(--color-fg-strong)]">
                <Link href={`${basePath}/${quote.id}`} className="hover:underline">
                  {quote.title}
                </Link>
              </td>
              {staff && <td className="px-4 py-3 text-[var(--color-fg-muted)]">{customerName}</td>}
              <td className="px-4 py-3">
                <QuoteStatus status={quote.status} />
              </td>
              <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                {formatEuros(quote.totalCents)}
              </td>
              <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                {formatQuoteDate(quote.createdAt)}
              </td>
              <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                {formatQuoteDate(quote.validUntil)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function formatQuoteDate(value: string | Date | null, withTime = false) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'short',
    ...(withTime ? { timeStyle: 'short' as const } : {}),
    timeZone: 'UTC',
  }).format(new Date(value));
}
