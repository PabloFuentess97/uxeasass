import Link from 'next/link';
import { FileText } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ContractStatus } from './contract-status';
import type { listContracts } from '@/lib/contracts/service';

export function ContractsList({
  rows,
  basePath,
  staff = false,
}: {
  rows: Awaited<ReturnType<typeof listContracts>>;
  basePath: string;
  staff?: boolean;
}) {
  if (!rows.length)
    return (
      <EmptyState
        icon={<FileText />}
        title="No hay contratos"
        description={
          staff
            ? 'Crea un contrato y envíalo al cliente para que pueda firmarlo.'
            : 'Aquí aparecerán los contratos que Wyweb te envíe para su firma.'
        }
      />
    );
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <table className="w-full text-sm">
        <caption className="sr-only">Contratos {staff ? 'de clientes' : 'de tu cuenta'}</caption>
        <thead className="bg-[var(--color-bg-subtle)]">
          <tr>
            {[
              'Nº de contrato',
              'Título',
              ...(staff ? ['Cliente'] : []),
              'Estado',
              'Desde',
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
          {rows.map(({ contract, customerName }) => (
            <tr
              key={contract.id}
              className="border-t border-[var(--color-border)] hover:bg-[var(--color-bg-subtle)]"
            >
              <td className="px-4 py-3 font-mono whitespace-nowrap">
                <Link
                  className="text-[var(--color-accent)] hover:underline focus-visible:[box-shadow:var(--ring)] focus-visible:outline-none"
                  href={`${basePath}/${contract.id}`}
                >
                  {contract.number}
                </Link>
              </td>
              <td className="px-4 py-3 text-[var(--color-fg-strong)]">
                <Link href={`${basePath}/${contract.id}`} className="hover:underline">
                  {contract.title}
                </Link>
              </td>
              {staff && <td className="px-4 py-3 text-[var(--color-fg-muted)]">{customerName}</td>}
              <td className="px-4 py-3">
                <ContractStatus status={contract.status} />
              </td>
              <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                {formatContractDate(contract.validFrom)}
              </td>
              <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                {formatContractDate(contract.validUntil)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function formatContractDate(value: string | Date | null, withTime = false) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'short',
    ...(withTime ? { timeStyle: 'short' as const } : {}),
    timeZone: 'UTC',
  }).format(new Date(value));
}
