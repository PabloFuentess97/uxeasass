import Link from 'next/link';
import { asc, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { customers } from '@/lib/db/schema';
import { requireProjectUser } from '@/lib/projects/access';
import { ProjectForm } from '@/components/projects/forms';
export const metadata = { title: 'Nuevo proyecto · Backoffice' };
export default async function Page() {
  await requireProjectUser(true);
  const options = await db
    .select({ id: customers.id, legalName: customers.legalName })
    .from(customers)
    .where(isNull(customers.deletedAt))
    .orderBy(asc(customers.legalName));
  return (
    <div className="max-w-3xl px-4 py-8 md:px-6 lg:px-8">
      <Link href="/admin/proyectos" className="text-sm text-[var(--color-accent)]">
        Volver a proyectos
      </Link>
      <h1 className="my-6 text-3xl font-semibold">Nuevo proyecto</h1>
      {options.length ? (
        <ProjectForm customers={options} />
      ) : (
        <p>Crea primero un cliente para poder añadir proyectos.</p>
      )}
    </div>
  );
}
