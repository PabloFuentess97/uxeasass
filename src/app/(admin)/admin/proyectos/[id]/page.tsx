import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { customers } from '@/lib/db/schema';
import { requireProjectUser } from '@/lib/projects/access';
import { getProject } from '@/lib/projects/service';
import { ProjectForm } from '@/components/projects/forms';
import { ProjectStatus, ProjectProgress, projectDate } from '@/components/projects/status';
export const metadata = { title: 'Detalle de proyecto · Backoffice' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireProjectUser(true);
  const { id } = await params;
  const project = await getProject(id);
  if (!project) notFound();
  const options = await db
    .select({ id: customers.id, legalName: customers.legalName })
    .from(customers)
    .where(isNull(customers.deletedAt))
    .orderBy(asc(customers.legalName));
  if (!options.some((c) => c.id === project.customerId))
    options.push({ id: project.customerId, legalName: project.customer.legalName });
  return (
    <div className="max-w-5xl px-4 py-8 md:px-6 lg:px-8">
      <Link href="/admin/proyectos" className="text-sm text-[var(--color-accent)]">
        Volver a proyectos
      </Link>
      <header className="my-6 flex flex-col gap-3">
        <p className="text-sm text-[var(--color-fg-muted)]">{project.customer.legalName}</p>
        <h1 className="text-3xl font-semibold">{project.name}</h1>
        <div>
          <ProjectStatus status={project.status} />
        </div>
        <p className="whitespace-pre-wrap">{project.description || 'Sin descripción.'}</p>
        <p className="tnum text-sm">
          Inicio: {projectDate(project.startDate)} · Entrega: {projectDate(project.dueDate)}
        </p>
        <ProjectProgress value={project.progress} />
      </header>
      <details className="mb-8 rounded-[var(--radius-2)] border border-[var(--color-border)] p-4">
        <summary className="cursor-pointer font-medium">Editar proyecto</summary>
        <div className="mt-4">
          <ProjectForm project={project} customers={options} />
        </div>
      </details>
      <section aria-labelledby="hitos">
        <h2 id="hitos" className="mb-4 text-2xl font-semibold">
          Hitos
        </h2>
        <div className="flex flex-col gap-4">
          {project.milestones.length === 0 && (
            <p className="text-[var(--color-fg-muted)]">
              Todavía no hay hitos. Añade la primera fase del proyecto.
            </p>
          )}
          {project.milestones.map((m) => (
            <article
              key={m.id}
              className="rounded-[var(--radius-2)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold">{m.name}</h3>
                <ProjectStatus status={m.status} />
              </div>
              <p className="tnum mt-3 text-sm text-[var(--color-fg-muted)]">
                Entrega: {projectDate(m.dueDate)}
              </p>
              <p className="mt-2 whitespace-pre-wrap">{m.description || 'Sin descripción.'}</p>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-[var(--color-accent)]">
                  Editar hito o cambiar estado
                </summary>
                <div className="mt-4">
                  <ProjectForm projectId={id} milestone={m} />
                </div>
              </details>
            </article>
          ))}
        </div>
        <details className="mt-6 rounded-[var(--radius-2)] border border-[var(--color-border)] p-4">
          <summary className="cursor-pointer font-medium">Añadir hito</summary>
          <div className="mt-4">
            <ProjectForm projectId={id} />
          </div>
        </details>
      </section>
    </div>
  );
}
