import Link from 'next/link';
import { FolderKanban } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { requireProjectUser } from '@/lib/projects/access';
import { listProjects } from '@/lib/projects/service';
import { ProjectProgress, ProjectStatus, projectDate } from '@/components/projects/status';
export const metadata = { title: 'Mis proyectos', robots: { index: false, follow: false } };
export default async function Page() {
  const user = await requireProjectUser(false);
  const data = await listProjects(user.id);
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-8">
        <p className="font-mono text-xs text-[var(--color-accent)]">ÁREA CLIENTE · PROYECTOS</p>
        <h1 className="mt-2 text-3xl font-semibold text-[var(--color-fg-strong)]">Mis proyectos</h1>
        <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
          Consulta el avance y las fases de tus proyectos.
        </p>
      </header>
      {data.length === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title="Sin proyectos"
          description="Cuando comencemos un proyecto, podrás seguir aquí sus fases y fechas."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => (
            <article
              key={p.id}
              className="flex flex-col gap-4 rounded-[var(--radius-2)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <h2 className="text-xl font-semibold">
                <Link
                  className="hover:text-[var(--color-accent)]"
                  href={`/area-cliente/proyectos/${p.id}`}
                >
                  {p.name}
                </Link>
              </h2>
              <div>
                <ProjectStatus status={p.status} />
              </div>
              <p className="tnum text-sm text-[var(--color-fg-muted)]">
                Entrega: {projectDate(p.dueDate)}
              </p>
              <ProjectProgress value={p.progress} />
              <Link
                href={`/area-cliente/proyectos/${p.id}`}
                className="text-sm text-[var(--color-accent)]"
              >
                Ver hitos
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
