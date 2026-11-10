import type { listVersions } from '@/lib/documents/versions';
import type { DocumentSnapshot } from '@/lib/db/schema';
import { formatEuros } from '@/lib/utils';

const labels: Record<keyof DocumentSnapshot, string> = {
  title: 'Título',
  terms: 'Condiciones',
  notes: 'Notas',
  validFrom: 'Fecha inicial',
  validUntil: 'Fecha final',
  items: 'Líneas',
};
export function VersionHistory({
  versions,
}: {
  versions: Awaited<ReturnType<typeof listVersions>>;
}) {
  return (
    <section className="mt-8 text-sm">
      <h2 className="mb-4 text-lg font-semibold text-[var(--color-fg-strong)]">
        Historial de versiones
      </h2>
      {!versions.length && (
        <p className="text-[var(--color-fg-muted)]">Todavía no hay versiones registradas.</p>
      )}
      {versions.map((version, index) => {
        const snapshot = version.snapshot;
        const previous = versions[index + 1]?.snapshot;
        const changes = previous
          ? (Object.keys(labels) as (keyof DocumentSnapshot)[])
              .filter((key) => JSON.stringify(snapshot[key]) !== JSON.stringify(previous[key]))
              .map((key) => labels[key])
          : [];
        return (
          <details key={version.id} className="border-b border-[var(--color-border)] py-4">
            <summary className="cursor-pointer rounded-sm py-2 focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
              Versión {version.versionNumber} ·{' '}
              {version.createdAt.toLocaleString('es-ES', { timeZone: 'UTC' })} (UTC) ·{' '}
              {version.actorName ?? 'Usuario'}
            </summary>
            <div className="space-y-4 py-4">
              <p className="text-[var(--color-fg-muted)]">
                {previous
                  ? `Cambios: ${changes.join(', ') || 'Sin cambios de contenido'}`
                  : 'Versión inicial registrada'}
              </p>
              <h3 className="font-semibold break-words">{snapshot.title}</h3>
              <p>
                Desde: {snapshot.validFrom ?? 'Sin fecha'} · Hasta:{' '}
                {snapshot.validUntil ?? 'Sin fecha'}
              </p>
              <p className="break-words whitespace-pre-wrap">
                {snapshot.terms ?? snapshot.notes ?? 'Sin notas'}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr>
                      {['Descripción', 'Cantidad', 'Precio', 'IVA', 'IRPF'].map((label) => (
                        <th key={label} scope="col" className="p-2">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.items.map((item, i) => (
                      <tr key={i} className="border-t border-[var(--color-border)]">
                        <td className="p-2 break-words whitespace-pre-wrap">{item.description}</td>
                        <td className="p-2">{item.quantity}</td>
                        <td className="p-2 whitespace-nowrap">
                          {formatEuros(item.unitPriceCents)}
                        </td>
                        <td className="p-2">
                          {item.vatRate === null ? 'No aplica' : `${item.vatRate} %`}
                        </td>
                        <td className="p-2">
                          {item.irpfRate === null ? 'No aplica' : `${item.irpfRate} %`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        );
      })}
    </section>
  );
}
