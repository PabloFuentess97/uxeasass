import type { Metadata } from 'next';
import { listCredentials } from '@/lib/credentials/service';
import { CredentialsTable } from '@/components/credentials/credentials-table';
import { requireClient } from '@/lib/auth/rbac';
export const metadata: Metadata = {
  title: 'Credenciales',
  robots: { index: false, follow: false },
};
export default async function Page() {
  await requireClient();
  const rows = await listCredentials();
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[var(--color-fg-strong)]">Credenciales</h1>
          <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
            Secretos cifrados en reposo. Cada revelación queda auditada.
          </p>
        </div>
      </header>
      <CredentialsTable rows={rows} />
    </div>
  );
}
