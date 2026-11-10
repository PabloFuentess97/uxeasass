import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireProjectUser } from '@/lib/projects/access';
import { getProject } from '@/lib/projects/service';
import { ProjectProgress, ProjectStatus, projectDate } from '@/components/projects/status';
export const metadata = { title: 'Avance del proyecto', robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireProjectUser(false);
  const { id } = await params;
  const project = await getProject(id, user.id);
  if (!project) notFound();
  return (
    <div className="max-w-4xl px-4 py-8 md:px-6 lg:px-8">
      <Link href="/area-cliente/proyectos" className="text-sm text-[var(--color-accent)]">
        Volver a mis proyectos
      </Link>
      <header className="my-6 flex flex-col gap-4">
        <h1 className="text-3xl font-semibold">{project.name}</h1>
        <div>
          <ProjectStatus status={project.status} />
        </div>
        <p className="whitespace-pre-wrap">
          {project.description || 'Todavía no hay una descripción del proyecto.'}
        </p>
        <p className="tnum text-sm text-[var(--color-fg-muted)]">
          Inicio: {projectDate(project.startDate)} · Entrega: {projectDate(project.dueDate)}
        </p>
        <ProjectProgress value={project.progress} />
      </header>
      <section aria-labelledby="hitos">
        <h2 id="hitos" className="mb-4 text-2xl font-semibold">
          Hitos del proyecto
        </h2>
        {project.milestones.length === 0 ? (
          <p className="text-[var(--color-fg-muted)]">
            Las fases se publicarán aquí cuando estén definidas.
          </p>
        ) : (
          <ol className="flex flex-col gap-4">
            {project.milestones.map((m) => (
              <li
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
                {m.description && <p className="mt-2 whitespace-pre-wrap">{m.description}</p>}
                {m.completedAt && (
                  <p className="tnum mt-3 text-sm text-[var(--color-success)]">
                    Completado el{' '}
                    {new Date(m.completedAt).toLocaleDateString('es-ES', {
                      timeZone: 'Europe/Madrid',
                    })}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
