import { FileImage, Download } from 'lucide-react';
import { assetLabels } from '@/lib/assets/validation';
import type { assets } from '@/lib/db/schema';
import { AssetForm } from './asset-form';
export function AssetGrid({
  rows,
  admin = false,
}: {
  rows: { asset: typeof assets.$inferSelect; customerName: string }[];
  admin?: boolean;
}) {
  if (!rows.length)
    return <p className="py-12 text-[var(--color-fg-muted)]">No hay activos con estos filtros.</p>;
  return (
    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map(({ asset: a, customerName }) => (
        <li
          key={a.id}
          className="min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]"
        >
          <div className="flex h-48 items-center justify-center bg-[var(--color-bg-subtle)]">
            {['image', 'logo'].includes(a.kind) &&
            ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'].includes(
              a.mimeType,
            ) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                loading="lazy"
                src={`/api/activos/${a.id}/download?preview=1`}
                alt={a.name}
                className="h-full w-full object-contain p-3"
              />
            ) : (
              <FileImage aria-hidden className="h-12 w-12 text-[var(--color-fg-muted)]" />
            )}
          </div>
          <div className="grid gap-3 p-4">
            <h2 className="font-semibold break-words">{a.name}</h2>
            <p className="text-sm text-[var(--color-fg-muted)]">
              {customerName} · {assetLabels[a.kind]} · {(a.sizeBytes / 1024).toFixed(1)} KB
            </p>
            {a.tags.length > 0 && <p className="text-sm break-words">{a.tags.join(', ')}</p>}
            {a.notes && (
              <p className="text-sm break-words whitespace-pre-wrap text-[var(--color-fg-muted)]">
                {a.notes}
              </p>
            )}
            <a
              href={`/api/activos/${a.id}/download`}
              className="inline-flex items-center gap-2 text-sm text-[var(--color-accent)] underline"
            >
              <Download className="h-4 w-4" />
              Descargar
            </a>
            {admin && (
              <details>
                <summary className="cursor-pointer text-sm">Editar activo</summary>
                <div className="pt-4">
                  <AssetForm asset={a} />
                </div>
              </details>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
