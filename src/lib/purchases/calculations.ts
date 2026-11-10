import { monthSchema } from './validation';
export function purchaseTotal(baseCents: number, vatCents: number, irpfCents = 0) {
  const total = baseCents + vatCents - irpfCents;
  if (!Number.isSafeInteger(baseCents + vatCents)) throw new Error('Importes fuera de rango');
  if (![baseCents, vatCents, irpfCents, total].every((v) => Number.isSafeInteger(v) && v >= 0))
    throw new Error('Importes fuera de rango');
  return total;
}
type Expense = {
  issueDate: string;
  baseCents: number;
  vatCents: number;
  totalCents: number;
  category: string;
  deletedAt?: Date | null;
};
export function summarizeMonth(rows: Expense[], month: string) {
  monthSchema.parse(month);
  const result = {
    baseCents: 0,
    vatCents: 0,
    totalCents: 0,
    byCategory: {} as Record<string, { baseCents: number; vatCents: number; totalCents: number }>,
  };
  for (const row of rows.filter((r) => !r.deletedAt && r.issueDate.slice(0, 7) === month)) {
    const category = (result.byCategory[row.category] ??= {
      baseCents: 0,
      vatCents: 0,
      totalCents: 0,
    });
    for (const key of ['baseCents', 'vatCents', 'totalCents'] as const) {
      result[key] += row[key];
      category[key] += row[key];
    }
  }
  return result;
}
export function renewalWindow(days: number, today = new Date().toISOString().slice(0, 10)) {
  if (!Number.isInteger(days) || days < 0 || days > 3660) throw new Error('Plazo no válido');
  const end = new Date(`${today}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + days);
  return { start: today, end: end.toISOString().slice(0, 10) };
}
export function isUpcomingRenewal(
  row: { status: string; nextBillingAt: string; deletedAt?: Date | null },
  days: number,
  today?: string,
) {
  const { start, end } = renewalWindow(days, today);
  return (
    !row.deletedAt &&
    row.status === 'active' &&
    row.nextBillingAt >= start &&
    row.nextBillingAt <= end
  );
}
/** Convierte la entrada decimal en euros a céntimos sin redondeos binarios. */
export function eurosToCents(input: string): number {
  const normalized = input.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized))
    throw new Error('Introduce un importe positivo con un máximo de dos decimales.');
  const [whole = '0', fraction = ''] = normalized.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(result)) throw new Error('Importe fuera de rango.');
  return result;
}
