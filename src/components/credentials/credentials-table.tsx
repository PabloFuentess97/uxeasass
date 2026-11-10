import Link from 'next/link';
import type { listCredentials } from '@/lib/credentials/service';
import { RevealButton } from './reveal-button';
import { DeleteCredentialButton } from './delete-button';
export function CredentialsTable({
  rows,
  customers = [],
  admin = false,
}: {
  rows: Awaited<ReturnType<typeof listCredentials>>;
  customers?: { id: string; legalName: string }[];
  admin?: boolean;
}) {
  if (!rows.length)
    return (
      <p className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-8 text-[var(--color-fg-muted)]">
        No hay credenciales disponibles.
      </p>
    );
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Credenciales disponibles; los secretos se revelan bajo demanda.
        </caption>
        <thead className="bg-[var(--color-bg-subtle)]">
          <tr>
            {[
              ...(admin ? ['Cliente'] : []),
              'Nombre',
              'Tipo',
              'Host / puerto',
              'Usuario',
              'Secreto',
              ...(admin ? ['Visibilidad'] : []),
              'Acciones',
            ].map((h) => (
              <th scope="col" className="p-3" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-[var(--color-border)]">
              {admin && (
                <td className="p-3">
                  {customers.find((c) => c.id === row.customerId)?.legalName ?? 'Cliente archivado'}
                </td>
              )}
              <td className="p-3">{row.name}</td>
              <td className="p-3">{row.type.toUpperCase()}</td>
              <td className="p-3 break-all">
                {row.host || '—'}
                {row.port ? `:${row.port}` : ''}
              </td>
              <td className="p-3">{row.username || '—'}</td>
              <td className="p-3">••••••••</td>
              {admin && (
                <td className="p-3">
                  <span className="rounded-[var(--radius-full)] bg-[var(--color-bg-subtle)] px-2 py-1 text-xs">
                    {row.visibleToClient ? 'Visible al cliente' : 'Solo equipo'}
                  </span>
                </td>
              )}
              <td className="p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <RevealButton id={row.id} name={row.name} />
                  {admin && (
                    <>
                      <Link
                        className="underline underline-offset-4"
                        href={`/admin/credenciales/${row.id}`}
                      >
                        Editar
                      </Link>
                      <DeleteCredentialButton id={row.id} />
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
