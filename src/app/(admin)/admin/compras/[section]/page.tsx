import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listSuppliers, listPurchaseInvoices, listSubscriptions } from '@/lib/purchases/service';
import { categories, monthSchema } from '@/lib/purchases/validation';
import { RecordForm } from '../record-form';
const selectClass =
  'h-10 w-full rounded-[var(--radius-button)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-fg-strong)] focus-visible:outline-none focus-visible:[box-shadow:var(--ring)]';
import { RecordsTable, type RecordRow } from '../records-table';
export default async function SectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { section } = await params;
  const parsedKind = z.enum(['proveedores', 'facturas', 'suscripciones']).safeParse(section);
  if (!parsedKind.success) notFound();
  const kind = parsedKind.data;
  const query = await searchParams;
  const get = (key: string) =>
    typeof query[key] === 'string' ? (query[key] as string) : undefined;
  const supplierId = z.uuid().safeParse(get('supplierId')).success ? get('supplierId') : undefined;
  const category = z.enum(categories).safeParse(get('category')).success
    ? get('category')
    : undefined;
  const statuses =
    kind === 'facturas'
      ? [
          ['pending', 'Pendiente'],
          ['paid', 'Pagada'],
        ]
      : [
          ['active', 'Activa'],
          ['paused', 'Pausada'],
          ['cancelled', 'Cancelada'],
        ];
  const status = statuses.some(([value]) => value === get('status')) ? get('status') : undefined;
  const month = monthSchema.safeParse(get('month')).success ? get('month') : undefined;
  const suppliers = await listSuppliers();
  const filters = { supplierId, category, status, month };
  const records =
    kind === 'proveedores'
      ? suppliers
      : kind === 'facturas'
        ? (await listPurchaseInvoices(filters)).map(({ invoice, supplierName }) => ({
            ...invoice,
            supplierName,
          }))
        : (await listSubscriptions(filters)).map(({ subscription, supplierName }) => ({
            ...subscription,
            supplierName,
          }));
  // La edición se resuelve sin los filtros para que un enlace permanezca utilizable.
  const editId = get('edit');
  let editing: (typeof records)[number] | undefined;
  if (editId) {
    if (!z.uuid().safeParse(editId).success) notFound();
    const all =
      kind === 'proveedores'
        ? suppliers
        : kind === 'facturas'
          ? (await listPurchaseInvoices()).map(({ invoice, supplierName }) => ({
              ...invoice,
              supplierName,
            }))
          : (await listSubscriptions()).map(({ subscription, supplierName }) => ({
              ...subscription,
              supplierName,
            }));
    editing = all.find((row) => row.id === editId);
    if (!editing) notFound();
  }
  const defaults: Record<string, string | number | null> = {};
  if (editing)
    for (const [key, value] of Object.entries(editing))
      if (value === null || typeof value === 'string' || typeof value === 'number')
        defaults[key] = value;
  const data: RecordRow[] = records.map((row) => ({
    ...row,
    name: 'number' in row ? `${row.supplierName} ${row.number}` : row.name,
  }));
  const title =
    kind === 'facturas'
      ? 'Facturas recibidas'
      : kind === 'proveedores'
        ? 'Proveedores'
        : 'Suscripciones';
  const select = (name: string, label: string, options: string[][], value?: string) => (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <select className={selectClass} name={name} defaultValue={value ?? ''}>
        <option value="">Todos</option>
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">
          {title} <span className="tnum text-[var(--color-fg-muted)]">({records.length})</span>
        </h2>
        <Button asChild variant="accent">
          <Link href={`/admin/compras/${kind}?new=1`}>
            <Plus className="h-4 w-4" />
            {kind === 'proveedores'
              ? 'Nuevo proveedor'
              : kind === 'facturas'
                ? 'Nueva factura'
                : 'Nueva suscripción'}
          </Link>
        </Button>
      </div>
      {(get('new') || editing) && (
        <>
          {kind !== 'proveedores' && suppliers.length === 0 ? (
            <p className="mb-6">
              Primero{' '}
              <Link className="underline" href="/admin/compras/proveedores?new=1">
                registra un proveedor
              </Link>
              .
            </p>
          ) : (
            <RecordForm
              key={editId ?? 'new'}
              kind={kind}
              id={editing?.id}
              defaults={defaults}
              suppliers={suppliers}
            />
          )}
        </>
      )}
      {kind !== 'proveedores' && (
        <form className="mb-6 flex flex-wrap items-end gap-3">
          {select(
            'supplierId',
            'Proveedor',
            suppliers.map((s) => [s.id, s.name]),
            supplierId,
          )}
          {select(
            'category',
            'Categoría',
            categories.map((c) => [c, c]),
            category,
          )}
          {select('status', 'Estado', statuses, status)}
          <label className="flex flex-col gap-1 text-sm">
            {kind === 'facturas' ? 'Mes de emisión' : 'Mes de renovación'}
            <Input type="month" name="month" defaultValue={month} className="tnum" />
          </label>
          <Button type="submit">Filtrar</Button>
          <Button asChild variant="ghost">
            <Link href={`/admin/compras/${kind}`}>Limpiar</Link>
          </Button>
        </form>
      )}
      <RecordsTable kind={kind} data={data} />
    </section>
  );
}
