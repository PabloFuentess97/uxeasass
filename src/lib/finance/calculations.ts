export const revenueStatuses = ['issued', 'paid', 'overdue'] as const;
type Invoice = { issuedAt: string | null; status: string; totalCents: number; vatCents: number };
type Purchase = {
  issueDate: string;
  totalCents: number;
  vatCents: number;
  category: string;
  deletedAt?: Date | null;
};
export function monthlyWindow(months = 12, now = new Date()) {
  if (!Number.isInteger(months) || months < 1 || months > 120)
    throw new Error('Número de meses no válido (1–120).');
  const dates = Array.from({ length: months }, (_, i) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months + 1 + i, 1))
      .toISOString()
      .slice(0, 7),
  );
  return {
    months: dates,
    start: `${dates[0]}-01`,
    end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
      .toISOString()
      .slice(0, 10),
  };
}
export function calculateProfitLoss(
  invoices: Invoice[],
  purchases: Purchase[],
  months = 12,
  now = new Date(),
) {
  const series = monthlyWindow(months, now).months.map((month) => {
    const revenue = invoices.filter(
      (r) => r.issuedAt?.slice(0, 7) === month && revenueStatuses.some((s) => s === r.status),
    );
    const expenses = purchases.filter((r) => !r.deletedAt && r.issueDate.slice(0, 7) === month);
    const ingresos = revenue.reduce((sum, r) => sum + r.totalCents, 0);
    const gastos = expenses.reduce((sum, r) => sum + r.totalCents, 0);
    return {
      month,
      ingresos,
      gastos,
      beneficio: ingresos - gastos,
      margen: ingresos === 0 ? 0 : (ingresos - gastos) / ingresos,
      ivaRepercutido: revenue.reduce((sum, r) => sum + r.vatCents, 0),
      ivaSoportado: expenses.reduce((sum, r) => sum + r.vatCents, 0),
    };
  });
  const summary = series[series.length - 1]!;
  const categories = new Map<string, number>();
  for (const row of purchases)
    if (!row.deletedAt && row.issueDate.slice(0, 7) === summary.month)
      categories.set(row.category, (categories.get(row.category) ?? 0) + row.totalCents);
  return {
    series,
    summary,
    expensesByCategory: Array.from(categories, ([category, totalCents]) => ({
      category,
      totalCents,
    })).sort((a, b) => b.totalCents - a.totalCents),
  };
}
