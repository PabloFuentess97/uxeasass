'use client';
import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/admin/data-table';
import type { SurveyRow } from '@/lib/surveys/core';

const columns: ColumnDef<SurveyRow>[] = [
  {
    accessorKey: 'ticketNumber',
    header: 'Ticket',
    cell: ({ row }) => (
      <Link
        href={`/admin/tickets/${row.original.ticketId}`}
        className="tnum text-[var(--color-accent)] hover:underline"
      >
        {row.original.ticketNumber}
      </Link>
    ),
  },
  {
    accessorKey: 'customerName',
    header: 'Cliente',
    cell: ({ row }) => (
      <Link href={`/admin/clientes/${row.original.customerId}`} className="hover:underline">
        {row.original.customerName}
      </Link>
    ),
  },
  {
    accessorKey: 'score',
    header: 'Puntuación',
    cell: ({ row }) => <span className="tnum">{row.original.score}/10</span>,
  },
  {
    accessorKey: 'comment',
    header: 'Comentario',
    cell: ({ row }) => (
      <p className="max-w-prose break-words whitespace-pre-wrap">
        {row.original.comment || 'Sin comentario'}
      </p>
    ),
  },
  {
    accessorKey: 'createdAt',
    header: 'Fecha',
    cell: ({ row }) => (
      <time
        dateTime={new Date(row.original.createdAt).toISOString()}
        className="tnum whitespace-nowrap"
      >
        {new Intl.DateTimeFormat('es-ES', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Europe/Madrid',
        }).format(new Date(row.original.createdAt))}
      </time>
    ),
  },
];
export function SurveysTable({ surveys }: { surveys: SurveyRow[] }) {
  return (
    <DataTable
      data={surveys}
      columns={columns}
      searchKey="ticketNumber"
      searchPlaceholder="Buscar por ticket…"
      pageSize={100}
      getRowId={(row) => row.id}
      emptyState={{
        title: 'Todavía no hay valoraciones',
        description:
          'Las respuestas aparecerán cuando los clientes valoren sus tickets resueltos o cerrados.',
      }}
    />
  );
}
