import type { Metadata } from 'next';
import { getProfitLoss } from '@/lib/finance/profit-loss';
import { ProfitLossChart } from './profit-loss-chart';

export const metadata: Metadata = {
  title: 'Beneficio · Backoffice',
  robots: { index: false, follow: false },
};
const money = (cents: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const monthLabel = (month: string) =>
  new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
const categoryLabels: Record<string, string> = {
  hosting: 'Hosting',
  software: 'Software',
  licencias: 'Licencias',
  servicios: 'Servicios',
  marketing: 'Marketing',
  material: 'Material',
  otro: 'Otro',
};
const panel =
  'rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5';
export default async function ProfitLossPage() {
  const { series, summary, expensesByCategory } = await getProfitLoss();
  const kpis = [
    { label: 'Ingresos del mes', value: money(summary.ingresos) },
    { label: 'Gastos del mes', value: money(summary.gastos) },
    {
      label: 'Beneficio del mes',
      value: money(summary.beneficio),
      tone: summary.beneficio < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]',
    },
    {
      label: 'Margen',
      value: new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 2 }).format(
        summary.margen,
      ),
    },
    {
      label: 'IVA repercutido / soportado',
      value: `${money(summary.ivaRepercutido)} / ${money(summary.ivaSoportado)}`,
    },
  ];
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--color-fg-strong)]">
          Beneficio
        </h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          {monthLabel(summary.month)} · Ingresos y compras por fecha de emisión, incluidos IVA y
          retenciones. No representa el flujo de caja.
        </p>
      </header>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((kpi) => (
          <div key={kpi.label} className={panel}>
            <dt className="text-sm text-[var(--color-fg-muted)]">{kpi.label}</dt>
            <dd
              className={`tnum mt-2 text-xl font-semibold break-words ${kpi.tone ?? 'text-[var(--color-fg-strong)]'}`}
            >
              {kpi.value}
            </dd>
          </div>
        ))}
      </dl>
      <section className={panel}>
        <h2 className="mb-4 text-lg font-semibold">Evolución mensual · últimos 12 meses</h2>
        <ProfitLossChart data={series} />
        <div className="mt-4 overflow-x-auto">
          <table className="tnum w-full text-sm">
            <caption className="sr-only">Ingresos, gastos y beneficio mensual en euros</caption>
            <thead>
              <tr className="border-b border-[var(--color-border)]">
                {['Mes', 'Ingresos', 'Gastos', 'Beneficio'].map((label, i) => (
                  <th
                    scope="col"
                    key={label}
                    className={`px-3 py-3 ${i ? 'text-right' : 'text-left'}`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.map((row) => (
                <tr key={row.month} className="border-b border-[var(--color-border)]">
                  <th scope="row" className="px-3 py-3 text-left font-normal whitespace-nowrap">
                    {monthLabel(row.month)}
                  </th>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.ingresos)}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">{money(row.gastos)}</td>
                  <td
                    className={`px-3 py-3 text-right whitespace-nowrap ${row.beneficio < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}
                  >
                    {money(row.beneficio)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={panel}>
        <h2 className="mb-4 text-lg font-semibold">
          Gastos por categoría · {monthLabel(summary.month)}
        </h2>
        {expensesByCategory.length === 0 ? (
          <p className="text-sm text-[var(--color-fg-muted)]">
            No hay compras registradas este mes.
          </p>
        ) : (
          <dl className="divide-y divide-[var(--color-border)]">
            {expensesByCategory.map((row) => (
              <div key={row.category} className="flex justify-between gap-4 py-3 text-sm">
                <dt>{categoryLabels[row.category] ?? row.category}</dt>
                <dd className="tnum">{money(row.totalCents)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
