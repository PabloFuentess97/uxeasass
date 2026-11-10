import 'server-only';
import { and, gte, lt, inArray, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { invoices, purchaseInvoices } from '@/lib/db/schema';
import { requireStaff } from '@/lib/auth/rbac';
import { calculateProfitLoss, monthlyWindow, revenueStatuses } from './calculations';

// Importes en céntimos; margen como razón. Fechas DATE con límites mensuales UTC.
export async function getProfitLoss(months = 12) {
  await requireStaff();
  const now = new Date();
  const { start, end } = monthlyWindow(months, now);
  return db.transaction(
    async (tx) => {
      const revenue = await tx
        .select({
          issuedAt: invoices.issuedAt,
          status: invoices.status,
          totalCents: invoices.totalCents,
          vatCents: invoices.vatCents,
        })
        .from(invoices)
        .where(
          and(
            gte(invoices.issuedAt, start),
            lt(invoices.issuedAt, end),
            inArray(invoices.status, [...revenueStatuses]),
          ),
        );
      const expenses = await tx
        .select({
          issueDate: purchaseInvoices.issueDate,
          totalCents: purchaseInvoices.totalCents,
          vatCents: purchaseInvoices.vatCents,
          category: purchaseInvoices.category,
        })
        .from(purchaseInvoices)
        .where(
          and(
            gte(purchaseInvoices.issueDate, start),
            lt(purchaseInvoices.issueDate, end),
            isNull(purchaseInvoices.deletedAt),
          ),
        );
      return calculateProfitLoss(revenue, expenses, months, now);
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}
export async function getPnlSummary() {
  const { summary, expensesByCategory } = await getProfitLoss(1);
  return { ...summary, expensesByCategory };
}
