'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
type Point = { month: string; ingresos: number; gastos: number; beneficio: number };
export function ProfitLossChart({ data }: { data: Point[] }) {
  const formatted = data.map((r) => ({
    month: r.month,
    Ingresos: r.ingresos / 100,
    Gastos: r.gastos / 100,
    Beneficio: r.beneficio / 100,
  }));
  return (
    <div className="h-72 w-full" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} accessibilityLayer={false}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'var(--color-fg-muted)' }} />
          <YAxis
            width={70}
            tick={{ fontSize: 10, fill: 'var(--color-fg-muted)' }}
            tickFormatter={(value) => `${value} €`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-3)',
            }}
            formatter={(value) =>
              new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(
                Number(value),
              )
            }
          />
          <Legend />
          <Bar dataKey="Ingresos" fill="var(--color-accent)" />
          <Bar dataKey="Gastos" fill="var(--color-danger)" />
          <Bar dataKey="Beneficio" fill="var(--color-success)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
