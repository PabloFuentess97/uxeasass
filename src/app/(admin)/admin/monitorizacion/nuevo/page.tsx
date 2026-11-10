import Link from 'next/link';
import { isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { customers } from '@/lib/db/schema';
import { SiteForm } from '../site-form';
export default async function Page() {
  const clients = await db
    .select({ id: customers.id, legalName: customers.legalName })
    .from(customers)
    .where(isNull(customers.deletedAt))
    .orderBy(customers.legalName);
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <Link href="/admin/monitorizacion" className="text-sm underline">
        Volver a monitorización
      </Link>
      <h1 className="my-6 text-3xl font-semibold">Nuevo sitio</h1>
      {clients.length ? (
        <SiteForm customers={clients} />
      ) : (
        <p>Crea un cliente antes de añadir un sitio.</p>
      )}
    </div>
  );
}
