import { requireStaff } from '@/lib/auth/rbac';
import { db } from '@/lib/db';
import { customers } from '@/lib/db/schema';
import { isNull } from 'drizzle-orm';
import { CredentialForm } from '@/components/credentials/credential-form';
export const metadata = { title: 'Credencial', robots: { index: false, follow: false } };
export default async function Page() {
  await requireStaff();
  const clients = await db
    .select({ id: customers.id, legalName: customers.legalName })
    .from(customers)
    .where(isNull(customers.deletedAt));
  return (
    <div className="px-4 py-8 md:px-8">
      <h1 className="mb-8 text-3xl font-semibold">Nueva credencial</h1>
      <CredentialForm customers={clients} />
    </div>
  );
}
