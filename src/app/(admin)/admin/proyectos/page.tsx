import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { requireProjectUser } from '@/lib/projects/access';
import { listProjects } from '@/lib/projects/service';
import { ProjectsTable } from './projects-table';
export const metadata = {
  title: 'Proyectos · Backoffice',
  robots: { index: false, follow: false },
};
export default async function Page() {
  await requireProjectUser(true);
  const data = await listProjects();
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[var(--color-accent)]">BACKOFFICE · PROYECTOS</p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--color-fg-strong)]">Proyectos</h1>
          <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
            Gestiona las fases y comparte el avance con cada cliente.
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href="/admin/proyectos/nuevo">
            <Plus className="h-4 w-4" />
            Nuevo proyecto
          </Link>
        </Button>
      </header>
      <ProjectsTable data={data} />
    </div>
  );
}
