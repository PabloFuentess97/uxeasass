import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireClient } from '@/lib/auth/rbac';
import { getContract, recordContractView } from '@/lib/contracts/service';
import { getClientIp } from '@/lib/rate-limit';
import { ContractDetail } from '@/components/contracts/contract-detail';
import { SignContractForm } from './sign-contract-form';

export const metadata: Metadata = {
  title: 'Detalle de contrato · Área cliente',
  robots: { index: false, follow: false },
};

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireClient();
  const { id } = await params;
  const data = await getContract(id, session.user.id);
  if (!data) notFound();
  await recordContractView(id, session.user.id, await getClientIp());
  const expired =
    data.contract.validUntil && data.contract.validUntil < new Date().toISOString().slice(0, 10);
  return (
    <ContractDetail
      data={data}
      basePath="/area-cliente/contratos"
      actions={
        data.contract.status === 'sent' ? (
          expired ? (
            <p role="status" className="text-sm text-[var(--color-warning)]">
              La vigencia de este contrato ha finalizado. Contacta con Wyweb para solicitar uno
              actualizado.
            </p>
          ) : (
            <SignContractForm id={id} defaultName={session.user.name} />
          )
        ) : undefined
      }
    />
  );
}
