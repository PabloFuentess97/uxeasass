import { requireStaff } from '@/lib/auth/rbac';
import { db } from '@/lib/db';
import { customers } from '@/lib/db/schema';
import { asc, isNull } from 'drizzle-orm';
import { listAssets } from '@/lib/assets/service';
import { assetKinds, assetLabels } from '@/lib/assets/validation';
import { AssetGrid } from '@/components/assets/asset-grid';
import { AssetForm } from '@/components/assets/asset-form';
import { Button } from '@/components/ui/button';
export const metadata = { title: 'Activos · Backoffice' };
export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; kind?: string }>;
}) {
  await requireStaff();
  const filters = await searchParams;
  const [rows, clients] = await Promise.all([
    listAssets(filters.customerId || undefined),
    db
      .select({ id: customers.id, name: customers.legalName })
      .from(customers)
      .where(isNull(customers.deletedAt))
      .orderBy(asc(customers.legalName)),
  ]);
  return (
    <div className="space-y-8 px-4 py-8 text-[var(--color-fg)] md:px-6 lg:px-8">
      <header>
        <h1 className="text-3xl font-semibold text-[var(--color-fg-strong)]">Activos digitales</h1>
        <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
          Organiza los logos, imágenes y materiales de marca de cada cliente.
        </p>
      </header>
      <details className="max-w-xl rounded border border-[var(--color-border)] p-4">
        <summary className="cursor-pointer font-semibold">Subir activo</summary>
        <div className="pt-4">
          <AssetForm customers={clients} />
        </div>
      </details>
      <form className="flex flex-wrap items-end gap-4">
        <label className="grid gap-1 text-sm">
          Cliente
          <select
            name="customerId"
            defaultValue={filters.customerId}
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2"
          >
            <option value="">Todos los clientes</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Tipo
          <select
            name="kind"
            defaultValue={filters.kind}
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2"
          >
            <option value="">Todos los tipos</option>
            {assetKinds.map((k) => (
              <option key={k} value={k}>
                {assetLabels[k]}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">Filtrar</Button>
      </form>
      <AssetGrid rows={rows.filter((r) => !filters.kind || r.asset.kind === filters.kind)} admin />
    </div>
  );
}
