'use client';
import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/admin/data-table';
import { ProjectStatus, ProjectProgress, projectDate } from '@/components/projects/status';
import type { ProjectListItem } from '@/lib/projects/service';
const columns: ColumnDef<ProjectListItem>[] = [
  {
    accessorKey: 'name',
    header: 'Proyecto',
    cell: ({ row }) => (
      <Link
        className="font-medium text-[var(--color-fg-strong)] hover:text-[var(--color-accent)]"
        href={`/admin/proyectos/${row.original.id}`}
      >
        {row.original.name}
      </Link>
    ),
  },
  { accessorKey: 'customerName', header: 'Cliente' },
  {
    accessorKey: 'status',
    header: 'Estado',
    cell: ({ row }) => <ProjectStatus status={row.original.status} />,
  },
  {
    accessorKey: 'progress',
    header: 'Avance',
    cell: ({ row }) => <ProjectProgress value={row.original.progress} />,
  },
  {
    accessorKey: 'startDate',
    header: 'Inicio',
    cell: ({ row }) => <span className="tnum">{projectDate(row.original.startDate)}</span>,
  },
  {
    accessorKey: 'dueDate',
    header: 'Entrega',
    cell: ({ row }) => <span className="tnum">{projectDate(row.original.dueDate)}</span>,
  },
];
export function ProjectsTable({ data }: { data: ProjectListItem[] }) {
  return (
    <DataTable
      data={data}
      columns={columns}
      searchKey="name"
      searchPlaceholder="Buscar proyecto…"
      emptyState={{
        title: 'Sin proyectos',
        description:
          'Crea un proyecto para organizar sus fases y compartir el avance con el cliente.',
      }}
    />
  );
}
