import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { VersionHistory } from '@/components/documents/version-history';
import { listVersions } from '@/lib/documents/versions';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth/rbac';
import { getContract } from '@/lib/contracts/service';
import { ContractDetail } from '@/components/contracts/contract-detail';
import { SendContractForm } from './send-contract-form';

export const metadata: Metadata = {
  title: 'Detalle de contrato · Backoffice',
  robots: { index: false, follow: false },
};

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const data = await getContract(id);
  if (!data) notFound();
  const versions = await listVersions('contract', id);
  return (
    <ContractDetail
      data={data}
      basePath="/admin/contratos"
      staff
      history={<VersionHistory versions={versions} />}
      edit={
        data.contract.status === 'draft' ? (
          <Button asChild variant="secondary">
            <Link href={`/admin/contratos/${id}/editar`}>Editar borrador</Link>
          </Button>
        ) : undefined
      }
      actions={data.contract.status === 'draft' ? <SendContractForm id={id} /> : undefined}
    />
  );
}
