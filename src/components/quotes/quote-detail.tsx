import { quoteTotals } from '@/lib/quotes/totals';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { QuoteStatus } from './quote-status';
import { formatQuoteDate } from './quotes-list';
import { formatEuros } from '@/lib/utils';
import type { getQuote } from '@/lib/quotes/service';

export function QuoteDetail({
  data,
  basePath,
  staff = false,
  actions,
  history,
  edit,
}: {
  data: NonNullable<Awaited<ReturnType<typeof getQuote>>>;
  basePath: string;
  staff?: boolean;
  actions?: ReactNode;
  history?: ReactNode;
  edit?: ReactNode;
}) {
  const { quote, customer, items, events } = data;
  const eventLabels: Record<string, string> = {
    updated: 'Borrador editado',
    created: 'Presupuesto creado',
    sent: 'Enviado al cliente',
    viewed: 'Consultado por el cliente',
    accepted: 'Presupuesto aceptado',
    converted: 'Convertido a factura',
    rejected: 'Presupuesto rechazado',
  };
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6 lg:px-8">
      <Link
        href={basePath}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--color-fg-muted)] hover:text-[var(--color-fg-strong)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
        Presupuestos
      </Link>
      <header className="mb-8 flex flex-col gap-4 md:flex-row md:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="font-mono text-sm text-[var(--color-fg-muted)]">{quote.number}</p>
          <h1 className="text-3xl font-semibold tracking-[-0.025em] break-words text-[var(--color-fg-strong)] md:text-4xl">
            {quote.title}
          </h1>
          <div>
            <QuoteStatus status={quote.status} />
          </div>
        </div>
        <Button asChild variant="primary" className="shrink-0">
          <a href={`/api/presupuestos/${quote.id}/pdf`}>
            <Download className="h-4 w-4" strokeWidth={1.5} />
            Descargar PDF
          </a>
        </Button>
      </header>
      <section className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h2 className="mb-2 text-base font-semibold text-[var(--color-fg-strong)]">Cliente</h2>
          <p className="text-sm">{customer.legalName}</p>
          <p className="font-mono text-xs text-[var(--color-fg-muted)]">{customer.cif}</p>
          <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
            {customer.addressLine1} {customer.addressLine2}
            <br />
            {customer.postalCode} {customer.city} · {customer.country}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h2 className="mb-2 text-base font-semibold text-[var(--color-fg-strong)]">
            Fechas del presupuesto
          </h2>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-[var(--color-fg-muted)]">Hasta</dt>
            <dd>{formatQuoteDate(quote.validUntil)}</dd>
            <dt className="text-[var(--color-fg-muted)]">Enviado</dt>
            <dd>{formatQuoteDate(quote.sentAt)}</dd>
          </dl>
        </div>
      </section>
      <section className="mb-6 overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <h2 className="border-b border-[var(--color-border)] px-5 py-3 text-base font-semibold text-[var(--color-fg-strong)]">
          Líneas del presupuesto
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-[var(--color-fg-muted)]">
              <tr>
                {['Descripción', 'Cantidad', 'Precio', 'Subtotal', 'IVA', 'IRPF', 'Total'].map(
                  (label) => (
                    <th
                      scope="col"
                      key={label}
                      className="px-4 py-3 text-left font-mono text-[10px] uppercase"
                    >
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-[var(--color-border)]">
                  <td className="px-4 py-3 break-words whitespace-pre-wrap">{item.description}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {Number(item.quantity).toLocaleString('es-ES')}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                    {formatEuros(item.unitPriceCents)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                    {formatEuros(Math.round(Number(item.quantity) * item.unitPriceCents))}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{Number(item.vatRate)} %</td>
                  <td className="px-4 py-3 font-mono text-xs">{Number(item.irpfRate)} %</td>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                    {formatEuros(quoteTotals([item]).totalCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="mb-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h2 className="mb-3 text-base font-semibold text-[var(--color-fg-strong)]">Notas</h2>
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{quote.notes}</p>
      </section>
      {quote.status === 'accepted' && (
        <section
          className="mb-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          role="status"
        >
          <h2 className="mb-2 text-base font-semibold text-[var(--color-fg-strong)]">
            Presupuesto aceptado
          </h2>
          <p className="text-sm">Aceptado el {formatQuoteDate(quote.acceptedAt, true)} (UTC).</p>
        </section>
      )}
      <dl className="mb-6 grid grid-cols-2 gap-2 text-sm">
        {Object.entries({
          'Base imponible': quoteTotals(items).subtotalCents,
          IVA: quoteTotals(items).vatCents,
          'IRPF retenido': -quoteTotals(items).irpfCents,
          Total: quoteTotals(items).totalCents,
        }).map(([label, amount]) => (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd className="font-mono">{formatEuros(amount)}</dd>
          </div>
        ))}
      </dl>
      {quote.invoiceId && (
        <p className="mb-6 text-sm">
          Factura creada:{' '}
          {staff || data.invoiceStatus !== 'draft' ? (
            <Link
              className="text-[var(--color-accent)] hover:underline"
              href={`${staff ? '/admin' : '/area-cliente'}/facturas/${quote.invoiceId}`}
            >
              Ver factura
            </Link>
          ) : (
            'Está en preparación. Podrás consultarla cuando se emita.'
          )}
        </p>
      )}
      {edit}
      {actions}
      {history}
      {staff && (
        <section className="mt-8">
          <h2 className="mb-4 text-lg font-semibold text-[var(--color-fg-strong)]">
            Historial del presupuesto
          </h2>
          <ol className="space-y-5 border-l border-[var(--color-border)] pl-5">
            {events.map(({ event, actorName }) => (
              <li key={event.id} className="text-sm">
                <p className="font-medium text-[var(--color-fg-strong)]">
                  {eventLabels[event.action] ?? event.action}
                </p>
                <p className="text-[var(--color-fg-muted)]">
                  {actorName ?? 'Sistema'} · {formatQuoteDate(event.createdAt, true)} (UTC)
                </p>
                {event.ip && (
                  <p className="font-mono text-xs text-[var(--color-fg-muted)]">IP: {event.ip}</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
