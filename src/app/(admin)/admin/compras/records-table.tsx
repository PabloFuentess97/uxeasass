'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Clock, PauseCircle, XCircle } from 'lucide-react';
import { DataTable } from '@/components/admin/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatEuros } from '@/lib/utils';
import type { Kind } from '@/lib/purchases/validation';
import { deleteAction } from './actions';
export type RecordRow = {
  id: string;
  name: string;
  supplierName?: string;
  cif?: string | null;
  email?: string | null;
  phone?: string | null;
  number?: string;
  issueDate?: string;
  category?: string;
  baseCents?: number;
  vatCents?: number;
  totalCents?: number;
  status?: string;
  costCents?: number;
  billingCycle?: string;
  nextBillingAt?: string;
  fileStorageKey?: string | null;
};
function DeleteButton({ kind, id }: { kind: Kind; id: string }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {confirm ? (
        <>
          <span className="text-xs">¿Eliminar este registro?</span>
          <Button
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const result = await deleteAction(kind, id);
                setMessage(result.message ?? '');
                setConfirm(false);
              })
            }
          >
            Confirmar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
            Cancelar
          </Button>
        </>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>
          Eliminar
        </Button>
      )}
      {message && (
        <span role="status" className="text-xs">
          {message}
        </span>
      )}
    </div>
  );
}
export function RecordsTable({ kind, data }: { kind: Kind; data: RecordRow[] }) {
  const text = (key: keyof RecordRow, header: string): ColumnDef<RecordRow> => ({
    accessorKey: key,
    header,
    cell: ({ row }) => <span>{row.original[key] ?? '—'}</span>,
  });
  const money = (
    key: 'baseCents' | 'vatCents' | 'totalCents' | 'costCents',
    header: string,
  ): ColumnDef<RecordRow> => ({
    accessorKey: key,
    header,
    cell: ({ row }) => (
      <span className="tnum whitespace-nowrap">{formatEuros(row.original[key] ?? 0)}</span>
    ),
  });
  const date = (key: 'issueDate' | 'nextBillingAt', header: string): ColumnDef<RecordRow> => ({
    accessorKey: key,
    header,
    cell: ({ row }) => (
      <span className="tnum whitespace-nowrap">
        {row.original[key]?.split('-').reverse().join('/')}
      </span>
    ),
  });
  const columns: ColumnDef<RecordRow>[] =
    kind === 'proveedores'
      ? [
          text('name', 'Nombre'),
          text('cif', 'CIF / NIF'),
          text('email', 'Email'),
          text('phone', 'Teléfono'),
        ]
      : kind === 'facturas'
        ? [
            {
              accessorKey: 'name',
              header: 'Proveedor',
              cell: ({ row }) => row.original.supplierName,
            },
            text('number', 'Nº factura'),
            date('issueDate', 'Emisión'),
            text('category', 'Categoría'),
            money('baseCents', 'Base'),
            money('vatCents', 'IVA'),
            money('totalCents', 'Total'),
          ]
        : [
            text('name', 'Nombre'),
            text('supplierName', 'Proveedor'),
            money('costCents', 'Coste'),
            {
              accessorKey: 'billingCycle',
              header: 'Ciclo',
              cell: ({ row }) => (row.original.billingCycle === 'annual' ? 'Anual' : 'Mensual'),
            },
            date('nextBillingAt', 'Próxima renovación'),
          ];
  if (kind !== 'proveedores')
    columns.push({
      accessorKey: 'status',
      header: 'Estado',
      cell: ({ row }) => {
        const status = row.original.status;
        const good = status === 'paid' || status === 'active';
        const Icon = good
          ? CheckCircle2
          : status === 'paused'
            ? PauseCircle
            : status === 'cancelled'
              ? XCircle
              : Clock;
        const label =
          status === 'paid'
            ? 'Pagada'
            : status === 'active'
              ? 'Activa'
              : status === 'paused'
                ? 'Pausada'
                : status === 'cancelled'
                  ? 'Cancelada'
                  : 'Pendiente';
        return (
          <Badge variant={good ? 'success' : status === 'cancelled' ? 'danger' : 'warning'}>
            <Icon className="h-3 w-3" />
            {label}
          </Badge>
        );
      },
    });
  columns.push({
    id: 'actions',
    header: 'Acciones',
    cell: ({ row }) => (
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" asChild>
          <Link href={`/admin/compras/${kind}?edit=${row.original.id}`}>Editar</Link>
        </Button>
        {row.original.fileStorageKey && (
          <a className="text-sm underline" href={`/admin/compras/facturas/${row.original.id}/pdf`}>
            Descargar PDF
          </a>
        )}
        <DeleteButton kind={kind} id={row.original.id} />
      </div>
    ),
  });
  return (
    <DataTable
      data={data}
      columns={columns}
      searchKey="name"
      searchPlaceholder={
        kind === 'facturas' ? 'Buscar por proveedor o número…' : 'Buscar por nombre…'
      }
      emptyState={{
        title: 'No hay registros',
        description: 'Crea un registro o cambia los filtros de búsqueda.',
      }}
      getRowId={(row) => row.id}
    />
  );
}
