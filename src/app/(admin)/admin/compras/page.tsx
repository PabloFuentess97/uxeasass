import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { expenseSummary, upcomingRenewals } from '@/lib/purchases/service';
import { monthSchema } from '@/lib/purchases/validation';
import { formatEuros } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month = monthSchema.safeParse(params.month).success
    ? params.month!
    : new Date().toISOString().slice(0, 7);
  const [summary, renewals] = await Promise.all([expenseSummary(month), upcomingRenewals(30)]);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-xl font-semibold">Resumen de compras</h2>
        <form className="flex items-end gap-2">
          <label className="text-sm">
            Mes
            <Input type="month" name="month" defaultValue={month} required className="tnum mt-1" />
          </label>
          <Button type="submit">Consultar</Button>
        </form>
      </div>
      <dl className="grid gap-4 sm:grid-cols-3">
        {[
          ['Base del mes', summary.baseCents],
          ['IVA soportado', summary.vatCents],
          ['Total a pagar', summary.totalCents],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-[var(--radius-3)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <dt className="text-sm text-[var(--color-fg-muted)]">{label}</dt>
            <dd className="tnum mt-3 text-2xl font-semibold">{formatEuros(Number(value))}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-[var(--color-fg-muted)]">
        Según la fecha de emisión. Total = base + IVA − IRPF. Las suscripciones se contabilizan al
        registrar su factura.
      </p>
      <section>
        <h2 className="mb-4 text-lg font-semibold">Gasto por categoría</h2>
        {Object.keys(summary.byCategory).length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)]">
                  <th className="p-3">Categoría</th>
                  <th className="p-3">Base</th>
                  <th className="p-3">IVA</th>
                  <th className="p-3">Total</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(summary.byCategory).map(([category, sums]) => (
                  <tr key={category} className="border-b border-[var(--color-border)]">
                    <th className="p-3 capitalize">{category}</th>
                    {[sums.baseCents, sums.vatCents, sums.totalCents].map((v, i) => (
                      <td key={i} className="tnum p-3">
                        {formatEuros(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-[var(--color-fg-muted)]">
            No hay facturas registradas en este mes.{' '}
            <Link className="underline" href="/admin/compras/facturas?new=1">
              Registrar una factura
            </Link>
          </p>
        )}
      </section>
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <CalendarClock className="h-5 w-5" /> Renovaciones en los próximos 30 días{' '}
          <span className="tnum">({renewals.length})</span>
        </h2>
        {renewals.length ? (
          <ul className="divide-y divide-[var(--color-border)]">
            {renewals.map(({ subscription: s, supplierName }) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <Link
                    href={`/admin/compras/suscripciones?edit=${s.id}`}
                    className="font-medium underline"
                  >
                    {s.name}
                  </Link>
                  <p className="text-sm text-[var(--color-fg-muted)]">{supplierName}</p>
                </div>
                <div className="tnum text-sm">
                  <time dateTime={s.nextBillingAt}>
                    {s.nextBillingAt.split('-').reverse().join('/')}
                  </time>{' '}
                  · {formatEuros(s.costCents)} / {s.billingCycle === 'annual' ? 'año' : 'mes'}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--color-fg-muted)]">
            No hay renovaciones previstas en los próximos 30 días.
          </p>
        )}
      </section>
    </div>
  );
}
