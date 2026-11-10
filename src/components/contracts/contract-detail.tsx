import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ContractStatus } from './contract-status';
import { formatContractDate } from './contracts-list';
import { formatEuros } from '@/lib/utils';
import type { getContract } from '@/lib/contracts/service';

export function ContractDetail({
  data,
  basePath,
  staff = false,
  actions,
  history,
  edit,
}: {
  data: NonNullable<Awaited<ReturnType<typeof getContract>>>;
  basePath: string;
  staff?: boolean;
  actions?: ReactNode;
  history?: ReactNode;
  edit?: ReactNode;
}) {
  const { contract, customer, items, events } = data;
  const eventLabels: Record<string, string> = {
    updated: 'Borrador editado',
    created: 'Contrato creado',
    sent: 'Enviado al cliente',
    viewed: 'Consultado por el cliente',
    signed: 'Contrato firmado',
    declined: 'Contrato rechazado',
  };
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6 lg:px-8">
      <Link
        href={basePath}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--color-fg-muted)] hover:text-[var(--color-fg-strong)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
        Contratos
      </Link>
      <header className="mb-8 flex flex-col gap-4 md:flex-row md:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="font-mono text-sm text-[var(--color-fg-muted)]">{contract.number}</p>
          <h1 className="text-3xl font-semibold tracking-[-0.025em] break-words text-[var(--color-fg-strong)] md:text-4xl">
            {contract.title}
          </h1>
          <div>
            <ContractStatus status={contract.status} />
          </div>
        </div>
        <Button asChild variant="primary" className="shrink-0">
          <a href={`/api/contratos/${contract.id}/pdf`}>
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
            Fechas del contrato
          </h2>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-[var(--color-fg-muted)]">Desde</dt>
            <dd>{formatContractDate(contract.validFrom)}</dd>
            <dt className="text-[var(--color-fg-muted)]">Hasta</dt>
            <dd>{formatContractDate(contract.validUntil)}</dd>
            <dt className="text-[var(--color-fg-muted)]">Enviado</dt>
            <dd>{formatContractDate(contract.sentAt)}</dd>
          </dl>
        </div>
      </section>
      <section className="mb-6 overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <h2 className="border-b border-[var(--color-border)] px-5 py-3 text-base font-semibold text-[var(--color-fg-strong)]">
          Servicios y compromisos
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-[var(--color-fg-muted)]">
              <tr>
                {['Descripción', 'Cantidad', 'Precio', 'Subtotal'].map((label) => (
                  <th
                    scope="col"
                    key={label}
                    className="px-4 py-3 text-left font-mono text-[10px] uppercase"
                  >
                    {label}
                  </th>
                ))}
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="mb-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h2 className="mb-3 text-base font-semibold text-[var(--color-fg-strong)]">
          Términos y condiciones
        </h2>
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{contract.terms}</p>
      </section>
      {contract.status === 'signed' && (
        <section
          className="mb-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          role="status"
        >
          <h2 className="mb-2 text-base font-semibold text-[var(--color-fg-strong)]">
            Contrato firmado
          </h2>
          <p className="text-sm">
            Firmado por <strong>{contract.signedName}</strong> el{' '}
            {formatContractDate(contract.signedAt, true)} (UTC).
          </p>
          {staff && (
            <p className="mt-2 font-mono text-xs text-[var(--color-fg-muted)]">
              IP: {contract.signedIp ?? 'No disponible'}
            </p>
          )}
        </section>
      )}
      {edit}
      {actions}
      {history}
      {staff && (
        <section className="mt-8">
          <h2 className="mb-4 text-lg font-semibold text-[var(--color-fg-strong)]">
            Historial del contrato
          </h2>
          <ol className="space-y-5 border-l border-[var(--color-border)] pl-5">
            {events.map(({ event, actorName }) => (
              <li key={event.id} className="text-sm">
                <p className="font-medium text-[var(--color-fg-strong)]">
                  {eventLabels[event.action] ?? event.action}
                </p>
                <p className="text-[var(--color-fg-muted)]">
                  {actorName ?? 'Sistema'} · {formatContractDate(event.createdAt, true)} (UTC)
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
