import { BatchSign } from './batch-sign';
import type { Metadata } from 'next';
import { requireClient } from '@/lib/auth/rbac';
import { listContracts } from '@/lib/contracts/service';
import { ContractsList } from '@/components/contracts/contracts-list';

export const metadata: Metadata = {
  title: 'Contratos · Área cliente',
  robots: { index: false, follow: false },
};

export default async function ContratosPage() {
  const session = await requireClient();
  const rows = await listContracts(session.user.id);
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-8 flex max-w-3xl flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--color-fg-strong)] md:text-4xl">
          Contratos
        </h1>
        <p className="text-sm text-[var(--color-fg-muted)]">
          Consulta las condiciones de tus servicios, firma los contratos pendientes y descarga los
          documentos firmados.
        </p>
      </header>
      <BatchSign contracts={rows.filter(r => r.contract.status === 'sent').map(r => ({ id: r.contract.id, title: r.contract.title, number: r.contract.number }))} />
      <ContractsList rows={rows} basePath="/area-cliente/contratos" />
    </div>
  );
}
