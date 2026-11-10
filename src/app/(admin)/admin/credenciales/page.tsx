import type { Metadata } from 'next';
import { listCredentials } from '@/lib/credentials/service';
import { CredentialsTable } from '@/components/credentials/credentials-table';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { requireStaff } from '@/lib/auth/rbac';
import { db } from '@/lib/db';
import { customers } from '@/lib/db/schema';
export const metadata: Metadata = {
  title: 'Credenciales',
  robots: { index: false, follow: false },
};
export default async function Page() {
  await requireStaff();
  const clients = await db
    .select({ id: customers.id, legalName: customers.legalName })
    .from(customers);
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
        <Button asChild>
          <Link href="/admin/credenciales/nuevo">Nueva credencial</Link>
        </Button>
      </header>
      <CredentialsTable rows={rows} customers={clients} admin />
    </div>
  );
}
