'use client';
import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, XCircle, HelpCircle, AlertTriangle } from 'lucide-react';
import { DataTable } from '@/components/admin/data-table';
import { Badge } from '@/components/ui/badge';
import { expiryAlert, type SiteStatus } from '@/lib/monitoring/rules';

export type SiteRow = {
  id: string;
  name: string;
  customerName: string;
  url: string;
  enabled: boolean;
  lastStatus: SiteStatus;
  lastCheckedAt: string | null;
  responseTimeMs: number | null;
  domainExpiresAt: string | null;
  sslExpiresAt: string | null;
};
export function StatusBadge({ status, enabled = true }: { status: SiteStatus; enabled?: boolean }) {
  const Icon =
    !enabled || status === 'unknown' ? HelpCircle : status === 'up' ? CheckCircle2 : XCircle;
  return (
    <Badge
      variant={
        !enabled || status === 'unknown' ? 'default' : status === 'up' ? 'success' : 'danger'
      }
    >
      <Icon aria-hidden className="h-3.5 w-3.5" />
      {!enabled
        ? 'Pausado'
        : status === 'up'
          ? 'Disponible'
          : status === 'down'
            ? 'Caído'
            : 'Sin comprobar'}
    </Badge>
  );
}
export function Expiry({ value, today }: { value: string | null; today: string }) {
  if (!value) return <span>Sin fecha</span>;
  const alert = expiryAlert('domain_expiring', value, new Date(today));
  return (
    <span className="inline-flex items-center gap-1">
      {alert && (
        <Badge variant={alert.severity === 'critical' ? 'danger' : 'warning'}>
          <AlertTriangle aria-hidden className="h-3.5 w-3.5" />
          {value < today.slice(0, 10) ? 'Caducado' : 'Próximo'}
        </Badge>
      )}
      <time dateTime={value}>{value.split('-').reverse().join('/')}</time>
    </span>
  );
}
export function SitesTable({ data, today }: { data: SiteRow[]; today: string }) {
  const columns: ColumnDef<SiteRow>[] = [
    {
      accessorKey: 'name',
      header: 'Nombre',
      cell: ({ row }) => (
        <Link
          className="font-medium underline underline-offset-4"
          href={`/admin/monitorizacion/${row.original.id}`}
        >
          {row.original.name}
        </Link>
      ),
    },
    { accessorKey: 'customerName', header: 'Cliente' },
    { accessorKey: 'url', header: 'URL' },
    {
      accessorKey: 'lastStatus',
      header: 'Estado',
      cell: ({ row }) => (
        <StatusBadge status={row.original.lastStatus} enabled={row.original.enabled} />
      ),
    },
    {
      accessorKey: 'lastCheckedAt',
      header: 'Última comprobación (UTC)',
      cell: ({ row }) =>
        row.original.lastCheckedAt
          ? new Date(row.original.lastCheckedAt).toLocaleString('es-ES', { timeZone: 'UTC' })
          : 'Pendiente',
    },
    {
      accessorKey: 'responseTimeMs',
      header: 'Respuesta',
      cell: ({ row }) =>
        row.original.responseTimeMs === null ? '—' : `${row.original.responseTimeMs} ms`,
    },
    {
      accessorKey: 'domainExpiresAt',
      header: 'Dominio',
      cell: ({ row }) => <Expiry value={row.original.domainExpiresAt} today={today} />,
    },
    {
      accessorKey: 'sslExpiresAt',
      header: 'SSL',
      cell: ({ row }) => <Expiry value={row.original.sslExpiresAt} today={today} />,
    },
  ];
  return (
    <DataTable
      data={data}
      columns={columns}
      searchKey="name"
      searchPlaceholder="Buscar sitio…"
      getRowId={(row) => row.id}
      emptyState={{
        title: 'Sin sitios monitorizados',
        description: 'Añade un sitio para comprobar su disponibilidad y sus caducidades.',
      }}
    />
  );
}
