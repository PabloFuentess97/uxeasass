import { requireClient } from '@/lib/auth/rbac';
import { listAssets } from '@/lib/assets/service';
import { AssetGrid } from '@/components/assets/asset-grid';
export const metadata = { title: 'Activos · Área cliente' };
export default async function AssetsPage() {
  await requireClient();
  const rows = await listAssets();
  return (
    <div className="space-y-8 px-4 py-8 text-[var(--color-fg)] md:px-6 lg:px-8">
      <header>
        <h1 className="text-3xl font-semibold text-[var(--color-fg-strong)]">
          Tus activos digitales
        </h1>
        <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
          Consulta y descarga tus logos, imágenes y materiales de marca.
        </p>
      </header>
      <AssetGrid rows={rows} />
    </div>
  );
}
